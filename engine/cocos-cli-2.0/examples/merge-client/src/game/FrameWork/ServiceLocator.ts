/**
 * ServiceLocator — 轻量级服务定位器
 *
 * 将全局单例的隐式依赖改为显式声明。
 * 在入口（LinkUp.ts）统一注册，消费者通过 get<Interface>(name) 获取。
 *
 * 用法:
 *   // 注册（在入口做一次）
 *   ServiceLocator.register("GameManager", GameManager.getInstance());
 *
 *   // 消费（在每个类顶部声明）
 *   private gm = ServiceLocator.get<IGameManager>("GameManager");
 *
 * 测试:
 *   ServiceLocator.register("GameManager", new MockGameManager());
 */
export class ServiceLocator {
    private constructor() {}
    private static services = new Map<string, unknown>();

    /** 注册服务实例。重复注册时覆盖原实例。 */
    static register<T>(name: string, service: T): void {
        ServiceLocator.services.set(name, service);
    }

    /** 获取已注册的服务实例。未注册时抛异常。 */
    static get<T>(name: string): T {
        const service = ServiceLocator.services.get(name);
        if (service === undefined) {
            throw new Error(`[ServiceLocator] ${name} 未注册`);
        }
        return service as T;
    }

    /** 检查是否已注册 */
    static has(name: string): boolean {
        return ServiceLocator.services.has(name);
    }

    /** Remove only the registering owner's instance, preserving a replacement root. */
    static unregister(name: string, service: unknown): void {
        if (ServiceLocator.services.get(name) === service) ServiceLocator.services.delete(name);
    }

    /** 重置所有注册（用于测试或热更） */
    static reset(): void {
        ServiceLocator.services.clear();
    }
}
