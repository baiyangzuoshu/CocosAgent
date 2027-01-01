import { signal } from './runtime/signals'
import { game } from '../game.config'

// 纯逻辑，不依赖 cc 或浏览器。
export class Wallet {
    readonly balance = signal<number>(game.initialBalance)

    collect(): number {
        this.balance.value += game.reward
        return this.balance.value
    }
}
