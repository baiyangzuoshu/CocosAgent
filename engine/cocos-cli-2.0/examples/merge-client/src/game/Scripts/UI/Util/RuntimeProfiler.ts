import { EventManager } from '../../../FrameWork/manager/EventManager';
import { UIComponent } from '../../../FrameWork/ui/UIComponent';

type RuntimeCall = (this: unknown, ...args: unknown[]) => unknown;

type PerformanceWithMemory = Performance & {
    memory?: { usedJSHeapSize?: number };
};

type ProfileEntry = {
    name: string;
    calls: number;
    totalMs: number;
    maxMs: number;
    created: number;
    instantiatedMs: number;
    destroyed: number;
    destroyMs: number;
};

type ProfileHook = {
    target: object;
    key: string;
    original: PropertyDescriptor | undefined;
    wrapper: RuntimeCall;
};

type ProfileSession = {
    entries: Map<string, ProfileEntry>;
    hooks: ProfileHook[];
    owners: WeakMap<object, string>;
    context: string;
    creationAvailable: boolean;
    instantiateAvailable: boolean;
    destructionAvailable: boolean;
    instantiateDepth: number;
    destroyFrame?: { childMs: number };
};

export type RuntimeProfileSnapshot = {
    usedJSHeapBytes: number | null;
    entries: ProfileEntry[];
    listenerCount: number;
    invalidListenerCount: number;
    invalidListeners: { name: string; count: number }[];
    creationAvailable: boolean;
    instantiateAvailable: boolean;
    destructionAvailable: boolean;
};

let activeProfiler: RuntimeProfiler | undefined;

export function profileRuntime(target: object, methodName: string, label: string): void {
    const descriptor = Object.getOwnPropertyDescriptor(target, methodName);
    if (!descriptor || typeof descriptor.value !== 'function') {
        return;
    }
    const original = descriptor.value as RuntimeCall;
    const wrapped = function (this: unknown, ...args: unknown[]) {
        if (!activeProfiler) {
            return original.apply(this, args);
        }
        return activeProfiler.measure(`${label}.${methodName}`, this, () => original.apply(this, args));
    };
    Object.defineProperty(target, methodName, {
        ...descriptor,
        value: wrapped,
    });
}

export default class RuntimeProfiler extends cc.Component {
    private session?: ProfileSession;
    private static readonly MaxEntries = 200;

    public startProfiling(): void {
        if (this.session) {
            return;
        }
        activeProfiler?.stop();
        const session: ProfileSession = {
            entries: new Map(),
            hooks: [],
            owners: new WeakMap(),
            context: '',
            creationAvailable: false,
            instantiateAvailable: false,
            destructionAvailable: false,
            instantiateDepth: 0,
        };
        this.session = session;
        // oxlint-disable-next-line no-this-alias -- keep the active profiler instance for global hooks.
        activeProfiler = this;
        const getProfiler = () => this;
        session.creationAvailable = this.hook(
            cc.Node.prototype,
            '_initDataFromPool',
            original =>
                function (...args: unknown[]) {
                    const result = original.apply(this, args);
                    if (getProfiler().session === session && this instanceof cc.Node && !(this instanceof cc.Scene)) {
                        getProfiler().entry(`节点@${session.context || getProfiler().owner(this)}`).created++;
                        if (session.context) {
                            session.owners.set(this, session.context);
                        }
                    }
                    return result;
                },
        );
        session.instantiateAvailable = this.hook(
            cc,
            'instantiate',
            original =>
                function (...args: unknown[]) {
                    if (getProfiler().session !== session) {
                        return original.apply(this, args);
                    }
                    const source = args[0] as cc.Prefab | cc.Node;
                    const sourceNode = source instanceof cc.Prefab ? source.data : source;
                    const owner = session.context || (sourceNode ? `资源:${sourceNode.name}` : '未归属');
                    const previousContext = session.context;
                    session.context = owner;
                    const outermost = session.instantiateDepth++ === 0;
                    const start = performance.now();
                    try {
                        return original.apply(this, args);
                    } finally {
                        const duration = Math.max(0, performance.now() - start);
                        session.instantiateDepth--;
                        session.context = previousContext;
                        if (getProfiler().session === session && outermost) {
                            getProfiler().entry(`节点@${owner}`).instantiatedMs += duration;
                            getProfiler().record(
                                (sourceNode?.name?.indexOf('FX_') === 0 ? '特效实例化@' : 'Prefab实例化@') + owner,
                                duration,
                            );
                        }
                    }
                },
        );
        session.destructionAvailable = this.hook(
            cc.Node.prototype,
            '_onPreDestroy',
            original =>
                function (...args: unknown[]) {
                    if (getProfiler().session !== session || this instanceof cc.Scene) {
                        return original.apply(this, args);
                    }
                    const owner = getProfiler().owner(this);
                    const parentFrame = session.destroyFrame;
                    const frame = { childMs: 0 };
                    session.destroyFrame = frame;
                    const start = performance.now();
                    try {
                        return original.apply(this, args);
                    } finally {
                        const duration = Math.max(0, performance.now() - start);
                        session.destroyFrame = parentFrame;
                        if (parentFrame) {
                            parentFrame.childMs += duration;
                        }
                        if (getProfiler().session === session) {
                            const entry = getProfiler().entry(`节点@${owner}`);
                            entry.destroyed++;
                            entry.destroyMs += Math.max(0, duration - frame.childMs);
                        }
                    }
                },
        );
        this.hook(
            cc.Node.prototype,
            'addComponent',
            original =>
                function (...args: unknown[]) {
                    if (getProfiler().session !== session) {
                        return original.apply(this, args);
                    }
                    const previousContext = session.context;
                    session.context = getProfiler().owner(this);
                    const start = performance.now();
                    try {
                        const component = original.apply(this, args);
                        if (component instanceof UIComponent && getProfiler().session === session) {
                            getProfiler().record(`页面挂载@${session.context}`, Math.max(0, performance.now() - start));
                            getProfiler().observeUI(component);
                        }
                        return component;
                    } finally {
                        session.context = previousContext;
                    }
                },
        );
        const scene = cc.director.getScene();
        const pending: cc.Node[] = scene && cc.isValid(scene, true) ? scene.children.slice() : [];
        while (pending.length > 0) {
            const node = pending.pop();
            if (!node || !cc.isValid(node, true)) {
                continue;
            }
            node.getComponents(UIComponent).forEach(component => this.observeUI(component));
            node.children.forEach(child => pending.push(child));
        }
    }

    public stop(): void {
        const session = this.session;
        this.session = undefined;
        if (activeProfiler === this) {
            activeProfiler = undefined;
        }
        if (!session) {
            return;
        }
        for (let index = session.hooks.length - 1; index >= 0; index--) {
            const hook = session.hooks[index];
            if ((hook.target as Record<string, unknown>)[hook.key] !== hook.wrapper) {
                continue;
            }
            if (hook.original) {
                Object.defineProperty(hook.target, hook.key, hook.original);
            } else {
                delete (hook.target as Record<string, unknown>)[hook.key];
            }
        }
        session.hooks.length = 0;
        session.entries.clear();
    }

    public resetWindow(): void {
        this.session?.entries.clear();
    }

    protected onDestroy(): void {
        this.stop();
    }

    public measure<T>(label: string, target: unknown, action: () => T): T {
        const session = this.session;
        if (!session) {
            return action();
        }
        const owner = this.owner(target);
        const previousContext = session.context;
        session.context = owner;
        const start = performance.now();
        try {
            return action();
        } finally {
            session.context = previousContext;
            if (this.session === session) {
                this.record(`${label}@${owner}`, Math.max(0, performance.now() - start));
            }
        }
    }

    public sample(): RuntimeProfileSnapshot {
        const session = this.session;
        const snapshot: RuntimeProfileSnapshot = {
            usedJSHeapBytes: this.getUsedJSHeapBytes(),
            entries: session ? Array.from(session.entries.values()).map(entry => ({ ...entry })) : [],
            listenerCount: 0,
            invalidListenerCount: 0,
            invalidListeners: [],
            creationAvailable: !!session?.creationAvailable,
            instantiateAvailable: !!session?.instantiateAvailable,
            destructionAvailable: !!session?.destructionAvailable,
        };
        if (!session) {
            return snapshot;
        }
        session.entries.clear();
        EventManager.getInstance().forEachListener((eventName, _callback, target) => {
            snapshot.listenerCount++;
            const owner = this.owner(target);
            const node = target instanceof cc.Component ? target.node : target instanceof cc.Node ? target : undefined;
            const invalid =
                (target instanceof cc.Component || target instanceof cc.Node) &&
                (!cc.isValid(target) || (!!node && !cc.isValid(node)));
            if (!invalid) {
                return;
            }
            snapshot.invalidListenerCount++;
            let name = `${eventName} -> ${owner}`;
            let entry = snapshot.invalidListeners.find(value => value.name === name);
            if (!entry && snapshot.invalidListeners.length >= RuntimeProfiler.MaxEntries - 1) {
                name = '其他失效监听';
                entry = snapshot.invalidListeners.find(value => value.name === name);
            }
            if (!entry) {
                entry = { name, count: 0 };
                snapshot.invalidListeners.push(entry);
            }
            entry.count++;
        });
        snapshot.invalidListeners.sort((left, right) => right.count - left.count);
        return snapshot;
    }

    private getUsedJSHeapBytes(): number | null {
        try {
            const memory =
                typeof performance === 'undefined' ? undefined : (performance as PerformanceWithMemory).memory;
            const usedBytes = memory?.usedJSHeapSize;
            return typeof usedBytes === 'number' && Number.isFinite(usedBytes) && usedBytes >= 0 ? usedBytes : null;
        } catch {
            return null;
        }
    }

    private owner(target: unknown): string {
        const session = this.session;
        const object =
            target && (typeof target === 'object' || typeof target === 'function') ? (target as object) : undefined;
        if (object && !cc.isValid(object)) {
            return session?.owners.get(object) || cc.js.getClassName(object) || '已销毁目标';
        }
        let node = target instanceof cc.Component ? target.node : target instanceof cc.Node ? target : undefined;
        const fallback = node?.name
            ? `节点:${node.name}`
            : object
              ? cc.js.getClassName(object) || '非节点目标'
              : '无目标';
        let owner = object ? session?.owners.get(object) || fallback : fallback;
        while (node && !(node instanceof cc.Scene)) {
            if (/^UI[A-Z]/.test(node.name)) {
                owner = node.name;
                break;
            }
            node = node.parent;
        }
        if (object) {
            session?.owners.set(object, owner);
        }
        return owner;
    }

    private observeUI(component: UIComponent): void {
        let prototype = Object.getPrototypeOf(component);
        while (prototype && prototype !== UIComponent.prototype) {
            if (Object.prototype.hasOwnProperty.call(prototype, 'initData')) {
                const getProfiler = () => this;
                const session = this.session;
                this.hook(
                    prototype,
                    'initData',
                    original =>
                        function (...args: unknown[]) {
                            if (getProfiler().session !== session) {
                                return original.apply(this, args);
                            }
                            return getProfiler().measure('页面initData', this, () => original.apply(this, args));
                        },
                );
                return;
            }
            prototype = Object.getPrototypeOf(prototype);
        }
    }

    private hook(target: object, key: string, create: (original: RuntimeCall) => RuntimeCall): boolean {
        const session = this.session;
        if (!session) {
            return false;
        }
        if (session.hooks.some(hook => hook.target === target && hook.key === key)) {
            return true;
        }
        const originalFunction = (target as Record<string, unknown>)[key];
        if (typeof originalFunction !== 'function') {
            return false;
        }
        const original = Object.getOwnPropertyDescriptor(target, key);
        if (
            original
                ? !original.configurable || original.writable === false || !('value' in original)
                : !Object.isExtensible(target)
        ) {
            return false;
        }
        const wrapper = create(originalFunction as RuntimeCall);
        Object.getOwnPropertyNames(originalFunction).forEach(name => {
            const current = Object.getOwnPropertyDescriptor(wrapper, name);
            const descriptor = Object.getOwnPropertyDescriptor(originalFunction, name);
            if (descriptor && (!current || current.configurable)) {
                Object.defineProperty(wrapper, name, descriptor);
            }
        });
        Object.defineProperty(target, key, {
            configurable: true,
            writable: true,
            enumerable: original?.enumerable || false,
            value: wrapper,
        });
        session.hooks.push({ target, key, original, wrapper });
        return true;
    }

    private record(name: string, duration: number): void {
        const entry = this.entry(name);
        entry.calls++;
        entry.totalMs += duration;
        entry.maxMs = Math.max(entry.maxMs, duration);
    }

    private entry(name: string): ProfileEntry {
        const session = this.session;
        if (!session) {
            throw new Error('RuntimeProfiler is not running');
        }
        const entries = session.entries;
        if (!entries.has(name) && entries.size >= RuntimeProfiler.MaxEntries - 1) {
            name = '其他来源';
        }
        let entry = entries.get(name);
        if (!entry) {
            entry = { name, calls: 0, totalMs: 0, maxMs: 0, created: 0, instantiatedMs: 0, destroyed: 0, destroyMs: 0 };
            entries.set(name, entry);
        }
        return entry;
    }
}

export function formatRuntimeProfile(snapshot: RuntimeProfileSnapshot): string {
    return snapshot.usedJSHeapBytes === null
        ? '当前JS堆占用 当前环境不支持读取'
        : `当前JS堆占用 ${(snapshot.usedJSHeapBytes / 1024 / 1024).toFixed(2)} MB`;
}
