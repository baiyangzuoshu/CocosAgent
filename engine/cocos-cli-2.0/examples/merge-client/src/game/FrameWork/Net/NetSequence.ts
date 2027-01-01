export default class NetSequence {
    private constructor() {}
    private static readonly MAX_REQUEST_ID = 2147483647;
    private static requestId = 0;

    public static next(): number {
        NetSequence.requestId++;
        if (NetSequence.requestId > NetSequence.MAX_REQUEST_ID) {
            NetSequence.requestId = 1;
        }
        return NetSequence.requestId;
    }
}
