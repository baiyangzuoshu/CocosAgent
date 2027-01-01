/* eslint-disable @typescript-eslint/no-extraneous-class */

export class MD5 {
    private static rotateLeft(lValue: number, iShiftBits: number): number {
        return (lValue << iShiftBits) | (lValue >>> (32 - iShiftBits));
    }

    private static addUnsigned(lX: number, lY: number): number {
        const lX4 = lX & 0x40000000;
        const lY4 = lY & 0x40000000;
        const lX8 = lX & 0x80000000;
        const lY8 = lY & 0x80000000;
        const lResult = (lX & 0x3fffffff) + (lY & 0x3fffffff);
        if (lX4 & lY4) {
            return lResult ^ 0x80000000 ^ lX8 ^ lY8;
        }
        if (lX4 | lY4) {
            if (lResult & 0x40000000) {
                return lResult ^ 0xc0000000 ^ lX8 ^ lY8;
            } else {
                return lResult ^ 0x40000000 ^ lX8 ^ lY8;
            }
        } else {
            return lResult ^ lX8 ^ lY8;
        }
    }

    private static F(x: number, y: number, z: number): number {
        return (x & y) | (~x & z);
    }

    private static G(x: number, y: number, z: number): number {
        return (x & z) | (y & ~z);
    }

    private static H(x: number, y: number, z: number): number {
        return x ^ y ^ z;
    }

    private static I(x: number, y: number, z: number): number {
        return y ^ (x | ~z);
    }

    // eslint-disable-next-line @typescript-eslint/max-params
    private static FF(a: number, b: number, c: number, d: number, x: number, s: number, ac: number): number {
        a = MD5.addUnsigned(a, MD5.addUnsigned(MD5.F(b, c, d), MD5.addUnsigned(x, ac)));
        return MD5.addUnsigned(MD5.rotateLeft(a, s), b);
    }

    // eslint-disable-next-line @typescript-eslint/max-params
    private static GG(a: number, b: number, c: number, d: number, x: number, s: number, ac: number): number {
        a = MD5.addUnsigned(a, MD5.addUnsigned(MD5.G(b, c, d), MD5.addUnsigned(x, ac)));
        return MD5.addUnsigned(MD5.rotateLeft(a, s), b);
    }

    // eslint-disable-next-line @typescript-eslint/max-params
    private static HH(a: number, b: number, c: number, d: number, x: number, s: number, ac: number): number {
        a = MD5.addUnsigned(a, MD5.addUnsigned(MD5.H(b, c, d), MD5.addUnsigned(x, ac)));
        return MD5.addUnsigned(MD5.rotateLeft(a, s), b);
    }

    // eslint-disable-next-line @typescript-eslint/max-params
    private static II(a: number, b: number, c: number, d: number, x: number, s: number, ac: number): number {
        a = MD5.addUnsigned(a, MD5.addUnsigned(MD5.I(b, c, d), MD5.addUnsigned(x, ac)));
        return MD5.addUnsigned(MD5.rotateLeft(a, s), b);
    }

    private static convertToWordArray(string: string): number[] {
        let lWordCount;
        const lMessageLength = string.length;
        const lNumberOfWordsTemp1 = lMessageLength + 8;
        const lNumberOfWordsTemp2 = (lNumberOfWordsTemp1 - (lNumberOfWordsTemp1 % 64)) / 64;
        const lNumberOfWords = (lNumberOfWordsTemp2 + 1) * 16;
        const lWordArray: number[] = new Array(lNumberOfWords - 1).fill(0);
        let lBytePosition;
        let lByteCount = 0;
        while (lByteCount < lMessageLength) {
            lWordCount = (lByteCount - (lByteCount % 4)) / 4;
            lBytePosition = (lByteCount % 4) * 8;
            lWordArray[lWordCount] = (lWordArray[lWordCount] | (string.charCodeAt(lByteCount) << lBytePosition)) >>> 0;
            lByteCount++;
        }
        lWordCount = (lByteCount - (lByteCount % 4)) / 4;
        lBytePosition = (lByteCount % 4) * 8;
        lWordArray[lWordCount] = lWordArray[lWordCount] | (0x80 << lBytePosition);
        lWordArray[lNumberOfWords - 2] = lMessageLength << 3;
        lWordArray[lNumberOfWords - 1] = lMessageLength >>> 29;
        return lWordArray;
    }

    private static wordToHex(lValue: number): string {
        let WordToHexValue = '',
            WordToHexValueTemp,
            lByte,
            lCount;
        for (lCount = 0; lCount <= 3; lCount++) {
            lByte = (lValue >>> (lCount * 8)) & 255;
            WordToHexValueTemp = `0${lByte.toString(16)}`;
            WordToHexValue += WordToHexValueTemp.substr(WordToHexValueTemp.length - 2, 2);
        }
        return WordToHexValue;
    }

    private static md5(string: string): string {
        const x = MD5.convertToWordArray(string);
        let a = 0x67452301;
        let b = 0xefcdab89;
        let c = 0x98badcfe;
        let d = 0x10325476;

        for (let k = 0; k < x.length; k += 16) {
            const AA = a;
            const BB = b;
            const CC = c;
            const DD = d;

            a = MD5.FF(a, b, c, d, x[k + 0], 7, 0xd76aa478);
            d = MD5.FF(d, a, b, c, x[k + 1], 12, 0xe8c7b756);
            c = MD5.FF(c, d, a, b, x[k + 2], 17, 0x242070db);
            b = MD5.FF(b, c, d, a, x[k + 3], 22, 0xc1bdceee);
            a = MD5.FF(a, b, c, d, x[k + 4], 7, 0xf57c0faf);
            d = MD5.FF(d, a, b, c, x[k + 5], 12, 0x4787c62a);
            c = MD5.FF(c, d, a, b, x[k + 6], 17, 0xa8304613);
            b = MD5.FF(b, c, d, a, x[k + 7], 22, 0xfd469501);
            a = MD5.FF(a, b, c, d, x[k + 8], 7, 0x698098d8);
            d = MD5.FF(d, a, b, c, x[k + 9], 12, 0x8b44f7af);
            c = MD5.FF(c, d, a, b, x[k + 10], 17, 0xffff5bb1);
            b = MD5.FF(b, c, d, a, x[k + 11], 22, 0x895cd7be);
            a = MD5.FF(a, b, c, d, x[k + 12], 7, 0x6b901122);
            d = MD5.FF(d, a, b, c, x[k + 13], 12, 0xfd987193);
            c = MD5.FF(c, d, a, b, x[k + 14], 17, 0xa679438e);
            b = MD5.FF(b, c, d, a, x[k + 15], 22, 0x49b40821);

            a = MD5.GG(a, b, c, d, x[k + 1], 5, 0xf61e2562);
            d = MD5.GG(d, a, b, c, x[k + 6], 9, 0xc040b340);
            c = MD5.GG(c, d, a, b, x[k + 11], 14, 0x265e5a51);
            b = MD5.GG(b, c, d, a, x[k + 0], 20, 0xe9b6c7aa);
            a = MD5.GG(a, b, c, d, x[k + 5], 5, 0xd62f105d);
            d = MD5.GG(d, a, b, c, x[k + 10], 9, 0x02441453);
            c = MD5.GG(c, d, a, b, x[k + 15], 14, 0xd8a1e681);
            b = MD5.GG(b, c, d, a, x[k + 4], 20, 0xe7d3fbc8);
            a = MD5.GG(a, b, c, d, x[k + 9], 5, 0x21e1cde6);
            d = MD5.GG(d, a, b, c, x[k + 14], 9, 0xc33707d6);
            c = MD5.GG(c, d, a, b, x[k + 3], 14, 0xf4d50d87);
            b = MD5.GG(b, c, d, a, x[k + 8], 20, 0x455a14ed);
            a = MD5.GG(a, b, c, d, x[k + 13], 5, 0xa9e3e905);
            d = MD5.GG(d, a, b, c, x[k + 2], 9, 0xfcefa3f8);
            c = MD5.GG(c, d, a, b, x[k + 7], 14, 0x676f02d9);
            b = MD5.GG(b, c, d, a, x[k + 12], 20, 0x8d2a4c8a);

            a = MD5.HH(a, b, c, d, x[k + 5], 4, 0xfffa3942);
            d = MD5.HH(d, a, b, c, x[k + 8], 11, 0x8771f681);
            c = MD5.HH(c, d, a, b, x[k + 11], 16, 0x6d9d6122);
            b = MD5.HH(b, c, d, a, x[k + 14], 23, 0xfde5380c);
            a = MD5.HH(a, b, c, d, x[k + 1], 4, 0xa4beea44);
            d = MD5.HH(d, a, b, c, x[k + 4], 11, 0x4bdecfa9);
            c = MD5.HH(c, d, a, b, x[k + 7], 16, 0xf6bb4b60);
            b = MD5.HH(b, c, d, a, x[k + 10], 23, 0xbebfbc70);
            a = MD5.HH(a, b, c, d, x[k + 13], 4, 0x289b7ec6);
            d = MD5.HH(d, a, b, c, x[k + 0], 11, 0xeaa127fa);
            c = MD5.HH(c, d, a, b, x[k + 3], 16, 0xd4ef3085);
            b = MD5.HH(b, c, d, a, x[k + 6], 23, 0x04881d05);
            a = MD5.HH(a, b, c, d, x[k + 9], 4, 0xd9d4d039);
            d = MD5.HH(d, a, b, c, x[k + 12], 11, 0xe6db99e5);
            c = MD5.HH(c, d, a, b, x[k + 15], 16, 0x1fa27cf8);
            b = MD5.HH(b, c, d, a, x[k + 2], 23, 0xc4ac5665);

            a = MD5.II(a, b, c, d, x[k + 0], 6, 0xf4292244);
            d = MD5.II(d, a, b, c, x[k + 7], 10, 0x432aff97);
            c = MD5.II(c, d, a, b, x[k + 14], 15, 0xab9423a7);
            b = MD5.II(b, c, d, a, x[k + 5], 21, 0xfc93a039);
            a = MD5.II(a, b, c, d, x[k + 12], 6, 0x655b59c3);
            d = MD5.II(d, a, b, c, x[k + 3], 10, 0x8f0ccc92);
            c = MD5.II(c, d, a, b, x[k + 10], 15, 0xffeff47d);
            b = MD5.II(b, c, d, a, x[k + 1], 21, 0x85845dd1);
            a = MD5.II(a, b, c, d, x[k + 8], 6, 0x6fa87e4f);
            d = MD5.II(d, a, b, c, x[k + 15], 10, 0xfe2ce6e0);
            c = MD5.II(c, d, a, b, x[k + 6], 15, 0xa3014314);
            b = MD5.II(b, c, d, a, x[k + 13], 21, 0x4e0811a1);
            a = MD5.II(a, b, c, d, x[k + 4], 6, 0xf7537e82);
            d = MD5.II(d, a, b, c, x[k + 11], 10, 0xbd3af235);
            c = MD5.II(c, d, a, b, x[k + 2], 15, 0x2ad7d2bb);
            b = MD5.II(b, c, d, a, x[k + 9], 21, 0xeb86d391);

            a = MD5.addUnsigned(a, AA);
            b = MD5.addUnsigned(b, BB);
            c = MD5.addUnsigned(c, CC);
            d = MD5.addUnsigned(d, DD);
        }

        return MD5.wordToHex(a) + MD5.wordToHex(b) + MD5.wordToHex(c) + MD5.wordToHex(d);
    }

    public static getMD5(input: string): string {
        return MD5.md5(input);
    }
}
