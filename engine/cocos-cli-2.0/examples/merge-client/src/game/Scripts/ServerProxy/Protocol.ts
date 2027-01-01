export const enum EServer {
  ServerNone = 'ServerNone',
  ServerSuccess = 'ServerSuccess',
  ServerFail = 'ServerFail',
  ServerTimeOut = 'ServerTimeOut',
}

// oxfmt-ignore
export const encodeEServer: { [key: string]: number } = {
  "ServerNone": 0,
  "ServerSuccess": 1,
  "ServerFail": 2,
  "ServerTimeOut": 3,
};

// oxfmt-ignore
export const decodeEServer: { [key: number]: EServer } = {
  0: EServer.ServerNone,
  1: EServer.ServerSuccess,
  2: EServer.ServerFail,
  3: EServer.ServerTimeOut,
};

// oxfmt-ignore
export const enum PacketType {
  PacketNone = 'PacketNone',
  PacketRequest = 'PacketRequest',
  PacketResponse = 'PacketResponse',
  PacketPush = 'PacketPush',
}

// oxfmt-ignore
export const encodePacketType: { [key: string]: number } = {
  "PacketNone": 0,
  "PacketRequest": 1,
  "PacketResponse": 2,
  "PacketPush": 3,
};

// oxfmt-ignore
export const decodePacketType: { [key: number]: PacketType } = {
  0: PacketType.PacketNone,
  1: PacketType.PacketRequest,
  2: PacketType.PacketResponse,
  3: PacketType.PacketPush,
};

// oxfmt-ignore
export const enum GiftPackKind {
  GIFT_PACK_KIND_NONE = 'GIFT_PACK_KIND_NONE',
  GIFT_PACK_KIND_STARTER = 'GIFT_PACK_KIND_STARTER',
  GIFT_PACK_KIND_LEVEL = 'GIFT_PACK_KIND_LEVEL',
  GIFT_PACK_KIND_STAMINA = 'GIFT_PACK_KIND_STAMINA',
}

// oxfmt-ignore
export const encodeGiftPackKind: { [key: string]: number } = {
  "GIFT_PACK_KIND_NONE": 0,
  "GIFT_PACK_KIND_STARTER": 1,
  "GIFT_PACK_KIND_LEVEL": 2,
  "GIFT_PACK_KIND_STAMINA": 3,
};

// oxfmt-ignore
export const decodeGiftPackKind: { [key: number]: GiftPackKind } = {
  0: GiftPackKind.GIFT_PACK_KIND_NONE,
  1: GiftPackKind.GIFT_PACK_KIND_STARTER,
  2: GiftPackKind.GIFT_PACK_KIND_LEVEL,
  3: GiftPackKind.GIFT_PACK_KIND_STAMINA,
};

// oxfmt-ignore
export const enum GiftPackTier {
  GIFT_PACK_TIER_NONE = 'GIFT_PACK_TIER_NONE',
  GIFT_PACK_TIER_STARTER = 'GIFT_PACK_TIER_STARTER',
  GIFT_PACK_TIER_LEVEL_NORMAL = 'GIFT_PACK_TIER_LEVEL_NORMAL',
  GIFT_PACK_TIER_LEVEL_ADVANCED = 'GIFT_PACK_TIER_LEVEL_ADVANCED',
  GIFT_PACK_TIER_STAMINA_LOW = 'GIFT_PACK_TIER_STAMINA_LOW',
  GIFT_PACK_TIER_STAMINA_HIGH = 'GIFT_PACK_TIER_STAMINA_HIGH',
  GIFT_PACK_TIER_STAMINA_TOP = 'GIFT_PACK_TIER_STAMINA_TOP',
}

// oxfmt-ignore
export const encodeGiftPackTier: { [key: string]: number } = {
  "GIFT_PACK_TIER_NONE": 0,
  "GIFT_PACK_TIER_STARTER": 1,
  "GIFT_PACK_TIER_LEVEL_NORMAL": 2,
  "GIFT_PACK_TIER_LEVEL_ADVANCED": 3,
  "GIFT_PACK_TIER_STAMINA_LOW": 4,
  "GIFT_PACK_TIER_STAMINA_HIGH": 5,
  "GIFT_PACK_TIER_STAMINA_TOP": 6,
};

// oxfmt-ignore
export const decodeGiftPackTier: { [key: number]: GiftPackTier } = {
  0: GiftPackTier.GIFT_PACK_TIER_NONE,
  1: GiftPackTier.GIFT_PACK_TIER_STARTER,
  2: GiftPackTier.GIFT_PACK_TIER_LEVEL_NORMAL,
  3: GiftPackTier.GIFT_PACK_TIER_LEVEL_ADVANCED,
  4: GiftPackTier.GIFT_PACK_TIER_STAMINA_LOW,
  5: GiftPackTier.GIFT_PACK_TIER_STAMINA_HIGH,
  6: GiftPackTier.GIFT_PACK_TIER_STAMINA_TOP,
};

// oxfmt-ignore
export const enum GiftPackStatus {
  GIFT_PACK_STATUS_NOT_TRIGGERED = 'GIFT_PACK_STATUS_NOT_TRIGGERED',
  GIFT_PACK_STATUS_ACTIVE = 'GIFT_PACK_STATUS_ACTIVE',
  GIFT_PACK_STATUS_PURCHASED = 'GIFT_PACK_STATUS_PURCHASED',
  GIFT_PACK_STATUS_EXPIRED = 'GIFT_PACK_STATUS_EXPIRED',
  GIFT_PACK_STATUS_REPLACED = 'GIFT_PACK_STATUS_REPLACED',
}

// oxfmt-ignore
export const encodeGiftPackStatus: { [key: string]: number } = {
  "GIFT_PACK_STATUS_NOT_TRIGGERED": 0,
  "GIFT_PACK_STATUS_ACTIVE": 1,
  "GIFT_PACK_STATUS_PURCHASED": 2,
  "GIFT_PACK_STATUS_EXPIRED": 3,
  "GIFT_PACK_STATUS_REPLACED": 4,
};

// oxfmt-ignore
export const decodeGiftPackStatus: { [key: number]: GiftPackStatus } = {
  0: GiftPackStatus.GIFT_PACK_STATUS_NOT_TRIGGERED,
  1: GiftPackStatus.GIFT_PACK_STATUS_ACTIVE,
  2: GiftPackStatus.GIFT_PACK_STATUS_PURCHASED,
  3: GiftPackStatus.GIFT_PACK_STATUS_EXPIRED,
  4: GiftPackStatus.GIFT_PACK_STATUS_REPLACED,
};

// oxfmt-ignore
export const enum GiftExpireReason {
  GIFT_EXPIRE_REASON_NONE = 'GIFT_EXPIRE_REASON_NONE',
  GIFT_EXPIRE_REASON_TIMEOUT = 'GIFT_EXPIRE_REASON_TIMEOUT',
  GIFT_EXPIRE_REASON_REPLACED = 'GIFT_EXPIRE_REASON_REPLACED',
}

// oxfmt-ignore
export const encodeGiftExpireReason: { [key: string]: number } = {
  "GIFT_EXPIRE_REASON_NONE": 0,
  "GIFT_EXPIRE_REASON_TIMEOUT": 1,
  "GIFT_EXPIRE_REASON_REPLACED": 2,
};

// oxfmt-ignore
export const decodeGiftExpireReason: { [key: number]: GiftExpireReason } = {
  0: GiftExpireReason.GIFT_EXPIRE_REASON_NONE,
  1: GiftExpireReason.GIFT_EXPIRE_REASON_TIMEOUT,
  2: GiftExpireReason.GIFT_EXPIRE_REASON_REPLACED,
};

// oxfmt-ignore
export const enum GiftTriggerScene {
  GIFT_TRIGGER_SCENE_NONE = 'GIFT_TRIGGER_SCENE_NONE',
  GIFT_TRIGGER_SCENE_UPGRADE_POPUP_CLOSED = 'GIFT_TRIGGER_SCENE_UPGRADE_POPUP_CLOSED',
  GIFT_TRIGGER_SCENE_ENERGY_PURCHASE_POPUP_CLOSED = 'GIFT_TRIGGER_SCENE_ENERGY_PURCHASE_POPUP_CLOSED',
}

// oxfmt-ignore
export const encodeGiftTriggerScene: { [key: string]: number } = {
  "GIFT_TRIGGER_SCENE_NONE": 0,
  "GIFT_TRIGGER_SCENE_UPGRADE_POPUP_CLOSED": 1,
  "GIFT_TRIGGER_SCENE_ENERGY_PURCHASE_POPUP_CLOSED": 2,
};

// oxfmt-ignore
export const decodeGiftTriggerScene: { [key: number]: GiftTriggerScene } = {
  0: GiftTriggerScene.GIFT_TRIGGER_SCENE_NONE,
  1: GiftTriggerScene.GIFT_TRIGGER_SCENE_UPGRADE_POPUP_CLOSED,
  2: GiftTriggerScene.GIFT_TRIGGER_SCENE_ENERGY_PURCHASE_POPUP_CLOSED,
};

// oxfmt-ignore
export const enum GiftInfiniteStatus {
  GIFT_INFINITE_STATUS_NONE = 'GIFT_INFINITE_STATUS_NONE',
  GIFT_INFINITE_STATUS_ACTIVE = 'GIFT_INFINITE_STATUS_ACTIVE',
  GIFT_INFINITE_STATUS_EXPIRED = 'GIFT_INFINITE_STATUS_EXPIRED',
}

// oxfmt-ignore
export const encodeGiftInfiniteStatus: { [key: string]: number } = {
  "GIFT_INFINITE_STATUS_NONE": 0,
  "GIFT_INFINITE_STATUS_ACTIVE": 1,
  "GIFT_INFINITE_STATUS_EXPIRED": 2,
};

// oxfmt-ignore
export const decodeGiftInfiniteStatus: { [key: number]: GiftInfiniteStatus } = {
  0: GiftInfiniteStatus.GIFT_INFINITE_STATUS_NONE,
  1: GiftInfiniteStatus.GIFT_INFINITE_STATUS_ACTIVE,
  2: GiftInfiniteStatus.GIFT_INFINITE_STATUS_EXPIRED,
};

// oxfmt-ignore
export const enum GiftInfiniteNodeType {
  GIFT_INFINITE_NODE_TYPE_NONE = 'GIFT_INFINITE_NODE_TYPE_NONE',
  GIFT_INFINITE_NODE_TYPE_FREE = 'GIFT_INFINITE_NODE_TYPE_FREE',
  GIFT_INFINITE_NODE_TYPE_PAY = 'GIFT_INFINITE_NODE_TYPE_PAY',
}

// oxfmt-ignore
export const encodeGiftInfiniteNodeType: { [key: string]: number } = {
  "GIFT_INFINITE_NODE_TYPE_NONE": 0,
  "GIFT_INFINITE_NODE_TYPE_FREE": 1,
  "GIFT_INFINITE_NODE_TYPE_PAY": 2,
};

// oxfmt-ignore
export const decodeGiftInfiniteNodeType: { [key: number]: GiftInfiniteNodeType } = {
  0: GiftInfiniteNodeType.GIFT_INFINITE_NODE_TYPE_NONE,
  1: GiftInfiniteNodeType.GIFT_INFINITE_NODE_TYPE_FREE,
  2: GiftInfiniteNodeType.GIFT_INFINITE_NODE_TYPE_PAY,
};

// oxfmt-ignore
export interface ItemInfo {
  id?: Long;
  num?: Long;
}

// oxfmt-ignore
export function encodeItemInfo(message: ItemInfo): Uint8Array {
  let bb = popByteBuffer();
  _encodeItemInfo(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeItemInfo(message: ItemInfo, bb: ByteBuffer): void {
  // optional uint64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional uint64 num = 2;
  let $num = message["num"];
  if ($num !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $num);
  }
}

// oxfmt-ignore
export function decodeItemInfo(binary: Uint8Array): ItemInfo {
  return _decodeItemInfo(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeItemInfo(bb: ByteBuffer): ItemInfo {
  let message: ItemInfo = {} as ItemInfo;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 num = 2;
      case 2: {
        message["num"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface BubbleConfigShowRes {
  id?: Long;
  price?: ItemInfo[];
  discount?: ItemInfo[];
}

// oxfmt-ignore
export function encodeBubbleConfigShowRes(message: BubbleConfigShowRes): Uint8Array {
  let bb = popByteBuffer();
  _encodeBubbleConfigShowRes(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeBubbleConfigShowRes(message: BubbleConfigShowRes, bb: ByteBuffer): void {
  // optional uint64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // repeated ItemInfo price = 2;
  let array$price = message["price"];
  if (array$price !== undefined) {
    for (let value of array$price) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeItemInfo(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated ItemInfo discount = 3;
  let array$discount = message["discount"];
  if (array$discount !== undefined) {
    for (let value of array$discount) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeItemInfo(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeBubbleConfigShowRes(binary: Uint8Array): BubbleConfigShowRes {
  return _decodeBubbleConfigShowRes(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeBubbleConfigShowRes(bb: ByteBuffer): BubbleConfigShowRes {
  let message: BubbleConfigShowRes = {} as BubbleConfigShowRes;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // repeated ItemInfo price = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["price"] || (message["price"] = []);
        values.push(_decodeItemInfo(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated ItemInfo discount = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["discount"] || (message["discount"] = []);
        values.push(_decodeItemInfo(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface GlobalConfigShowRes {
  id?: string;
  price?: ItemInfo[];
}

// oxfmt-ignore
export function encodeGlobalConfigShowRes(message: GlobalConfigShowRes): Uint8Array {
  let bb = popByteBuffer();
  _encodeGlobalConfigShowRes(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeGlobalConfigShowRes(message: GlobalConfigShowRes, bb: ByteBuffer): void {
  // optional string id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 10);
    writeString(bb, $id);
  }

  // repeated ItemInfo price = 2;
  let array$price = message["price"];
  if (array$price !== undefined) {
    for (let value of array$price) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeItemInfo(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeGlobalConfigShowRes(binary: Uint8Array): GlobalConfigShowRes {
  return _decodeGlobalConfigShowRes(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeGlobalConfigShowRes(bb: ByteBuffer): GlobalConfigShowRes {
  let message: GlobalConfigShowRes = {} as GlobalConfigShowRes;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional string id = 1;
      case 1: {
        message["id"] = readString(bb, readVarint32(bb));
        break;
      }

      // repeated ItemInfo price = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["price"] || (message["price"] = []);
        values.push(_decodeItemInfo(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface DayTaskConfigShowRes {
  id?: Long;
  name?: string;
  desc?: string;
  res?: string;
  sneed?: Long;
  need?: Long;
  cate?: Long;
  point?: Long;
  reward_daily?: Long;
  rewards?: ItemInfo[];
  sneed_buff?: ItemInfo[];
  need_buff?: ItemInfo[];
  rank?: Long;
}

// oxfmt-ignore
export function encodeDayTaskConfigShowRes(message: DayTaskConfigShowRes): Uint8Array {
  let bb = popByteBuffer();
  _encodeDayTaskConfigShowRes(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeDayTaskConfigShowRes(message: DayTaskConfigShowRes, bb: ByteBuffer): void {
  // optional uint64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional string name = 2;
  let $name = message["name"];
  if ($name !== undefined) {
    writeVarint32(bb, 18);
    writeString(bb, $name);
  }

  // optional string desc = 3;
  let $desc = message["desc"];
  if ($desc !== undefined) {
    writeVarint32(bb, 26);
    writeString(bb, $desc);
  }

  // optional string res = 4;
  let $res = message["res"];
  if ($res !== undefined) {
    writeVarint32(bb, 34);
    writeString(bb, $res);
  }

  // optional uint64 sneed = 5;
  let $sneed = message["sneed"];
  if ($sneed !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $sneed);
  }

  // optional uint64 need = 6;
  let $need = message["need"];
  if ($need !== undefined) {
    writeVarint32(bb, 48);
    writeVarint64(bb, $need);
  }

  // optional uint64 cate = 7;
  let $cate = message["cate"];
  if ($cate !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, $cate);
  }

  // optional uint64 point = 8;
  let $point = message["point"];
  if ($point !== undefined) {
    writeVarint32(bb, 64);
    writeVarint64(bb, $point);
  }

  // optional uint64 reward_daily = 9;
  let $reward_daily = message["reward_daily"];
  if ($reward_daily !== undefined) {
    writeVarint32(bb, 72);
    writeVarint64(bb, $reward_daily);
  }

  // repeated ItemInfo rewards = 10;
  let array$rewards = message["rewards"];
  if (array$rewards !== undefined) {
    for (let value of array$rewards) {
      writeVarint32(bb, 82);
      let nested = popByteBuffer();
      _encodeItemInfo(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated ItemInfo sneed_buff = 11;
  let array$sneed_buff = message["sneed_buff"];
  if (array$sneed_buff !== undefined) {
    for (let value of array$sneed_buff) {
      writeVarint32(bb, 90);
      let nested = popByteBuffer();
      _encodeItemInfo(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated ItemInfo need_buff = 12;
  let array$need_buff = message["need_buff"];
  if (array$need_buff !== undefined) {
    for (let value of array$need_buff) {
      writeVarint32(bb, 98);
      let nested = popByteBuffer();
      _encodeItemInfo(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional uint64 rank = 13;
  let $rank = message["rank"];
  if ($rank !== undefined) {
    writeVarint32(bb, 104);
    writeVarint64(bb, $rank);
  }
}

// oxfmt-ignore
export function decodeDayTaskConfigShowRes(binary: Uint8Array): DayTaskConfigShowRes {
  return _decodeDayTaskConfigShowRes(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeDayTaskConfigShowRes(bb: ByteBuffer): DayTaskConfigShowRes {
  let message: DayTaskConfigShowRes = {} as DayTaskConfigShowRes;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional string name = 2;
      case 2: {
        message["name"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional string desc = 3;
      case 3: {
        message["desc"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional string res = 4;
      case 4: {
        message["res"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional uint64 sneed = 5;
      case 5: {
        message["sneed"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 need = 6;
      case 6: {
        message["need"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 cate = 7;
      case 7: {
        message["cate"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 point = 8;
      case 8: {
        message["point"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 reward_daily = 9;
      case 9: {
        message["reward_daily"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // repeated ItemInfo rewards = 10;
      case 10: {
        let limit = pushTemporaryLength(bb);
        let values = message["rewards"] || (message["rewards"] = []);
        values.push(_decodeItemInfo(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated ItemInfo sneed_buff = 11;
      case 11: {
        let limit = pushTemporaryLength(bb);
        let values = message["sneed_buff"] || (message["sneed_buff"] = []);
        values.push(_decodeItemInfo(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated ItemInfo need_buff = 12;
      case 12: {
        let limit = pushTemporaryLength(bb);
        let values = message["need_buff"] || (message["need_buff"] = []);
        values.push(_decodeItemInfo(bb));
        bb["limit"] = limit;
        break;
      }

      // optional uint64 rank = 13;
      case 13: {
        message["rank"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface GiftConfigShowRes {
  id?: Long;
  group?: Long;
  cate?: Long;
  type?: Long;
  value?: Long[];
  last?: Long;
  price?: ItemInfo[];
  cost?: ItemInfo[];
  reward?: ItemInfo[];
  popup?: Long;
  max?: Long;
  cd?: Long;
  start?: string;
  end?: string;
  name?: string;
  res?: string;
  gift_id?: Long;
}

// oxfmt-ignore
export function encodeGiftConfigShowRes(message: GiftConfigShowRes): Uint8Array {
  let bb = popByteBuffer();
  _encodeGiftConfigShowRes(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeGiftConfigShowRes(message: GiftConfigShowRes, bb: ByteBuffer): void {
  // optional uint64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional uint64 group = 2;
  let $group = message["group"];
  if ($group !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $group);
  }

  // optional uint64 cate = 3;
  let $cate = message["cate"];
  if ($cate !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $cate);
  }

  // optional uint64 type = 4;
  let $type = message["type"];
  if ($type !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $type);
  }

  // repeated int64 value = 5;
  let array$value = message["value"];
  if (array$value !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$value) {
      writeVarint64(packed, value);
    }
    writeVarint32(bb, 42);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int64 last = 6;
  let $last = message["last"];
  if ($last !== undefined) {
    writeVarint32(bb, 48);
    writeVarint64(bb, $last);
  }

  // repeated ItemInfo price = 7;
  let array$price = message["price"];
  if (array$price !== undefined) {
    for (let value of array$price) {
      writeVarint32(bb, 58);
      let nested = popByteBuffer();
      _encodeItemInfo(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated ItemInfo cost = 8;
  let array$cost = message["cost"];
  if (array$cost !== undefined) {
    for (let value of array$cost) {
      writeVarint32(bb, 66);
      let nested = popByteBuffer();
      _encodeItemInfo(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated ItemInfo reward = 9;
  let array$reward = message["reward"];
  if (array$reward !== undefined) {
    for (let value of array$reward) {
      writeVarint32(bb, 74);
      let nested = popByteBuffer();
      _encodeItemInfo(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 popup = 10;
  let $popup = message["popup"];
  if ($popup !== undefined) {
    writeVarint32(bb, 80);
    writeVarint64(bb, $popup);
  }

  // optional int64 max = 11;
  let $max = message["max"];
  if ($max !== undefined) {
    writeVarint32(bb, 88);
    writeVarint64(bb, $max);
  }

  // optional int64 cd = 12;
  let $cd = message["cd"];
  if ($cd !== undefined) {
    writeVarint32(bb, 96);
    writeVarint64(bb, $cd);
  }

  // optional string start = 13;
  let $start = message["start"];
  if ($start !== undefined) {
    writeVarint32(bb, 106);
    writeString(bb, $start);
  }

  // optional string end = 14;
  let $end = message["end"];
  if ($end !== undefined) {
    writeVarint32(bb, 114);
    writeString(bb, $end);
  }

  // optional string name = 15;
  let $name = message["name"];
  if ($name !== undefined) {
    writeVarint32(bb, 122);
    writeString(bb, $name);
  }

  // optional string res = 16;
  let $res = message["res"];
  if ($res !== undefined) {
    writeVarint32(bb, 130);
    writeString(bb, $res);
  }

  // optional uint64 gift_id = 17;
  let $gift_id = message["gift_id"];
  if ($gift_id !== undefined) {
    writeVarint32(bb, 136);
    writeVarint64(bb, $gift_id);
  }
}

// oxfmt-ignore
export function decodeGiftConfigShowRes(binary: Uint8Array): GiftConfigShowRes {
  return _decodeGiftConfigShowRes(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeGiftConfigShowRes(bb: ByteBuffer): GiftConfigShowRes {
  let message: GiftConfigShowRes = {} as GiftConfigShowRes;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 group = 2;
      case 2: {
        message["group"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 cate = 3;
      case 3: {
        message["cate"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 type = 4;
      case 4: {
        message["type"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // repeated int64 value = 5;
      case 5: {
        let values = message["value"] || (message["value"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint64(bb, /* unsigned */ false));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint64(bb, /* unsigned */ false));
        }
        break;
      }

      // optional int64 last = 6;
      case 6: {
        message["last"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated ItemInfo price = 7;
      case 7: {
        let limit = pushTemporaryLength(bb);
        let values = message["price"] || (message["price"] = []);
        values.push(_decodeItemInfo(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated ItemInfo cost = 8;
      case 8: {
        let limit = pushTemporaryLength(bb);
        let values = message["cost"] || (message["cost"] = []);
        values.push(_decodeItemInfo(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated ItemInfo reward = 9;
      case 9: {
        let limit = pushTemporaryLength(bb);
        let values = message["reward"] || (message["reward"] = []);
        values.push(_decodeItemInfo(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 popup = 10;
      case 10: {
        message["popup"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 max = 11;
      case 11: {
        message["max"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 cd = 12;
      case 12: {
        message["cd"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional string start = 13;
      case 13: {
        message["start"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional string end = 14;
      case 14: {
        message["end"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional string name = 15;
      case 15: {
        message["name"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional string res = 16;
      case 16: {
        message["res"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional uint64 gift_id = 17;
      case 17: {
        message["gift_id"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface GiftPackState {
  instance_id?: string;
  config_id?: Long;
  kind?: GiftPackKind;
  tier?: GiftPackTier;
  level?: Long;
  status?: GiftPackStatus;
  trigger_time?: Long;
  expire_time?: Long;
  cooldown_end_time?: Long;
  entry_visible?: boolean;
  expire_reason?: GiftExpireReason;
  purchase_time?: Long;
  bill_no?: string;
  popup_available?: boolean;
  popup_remaining_time?: Long;
  cooldown_remaining_time?: Long;
  low_tier_purchasable?: boolean;
}

// oxfmt-ignore
export function encodeGiftPackState(message: GiftPackState): Uint8Array {
  let bb = popByteBuffer();
  _encodeGiftPackState(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeGiftPackState(message: GiftPackState, bb: ByteBuffer): void {
  // optional string instance_id = 1;
  let $instance_id = message["instance_id"];
  if ($instance_id !== undefined) {
    writeVarint32(bb, 10);
    writeString(bb, $instance_id);
  }

  // optional int64 config_id = 2;
  let $config_id = message["config_id"];
  if ($config_id !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $config_id);
  }

  // optional GiftPackKind kind = 3;
  let $kind = message["kind"];
  if ($kind !== undefined) {
    writeVarint32(bb, 24);
    writeVarint32(bb, encodeGiftPackKind[$kind]);
  }

  // optional GiftPackTier tier = 4;
  let $tier = message["tier"];
  if ($tier !== undefined) {
    writeVarint32(bb, 32);
    writeVarint32(bb, encodeGiftPackTier[$tier]);
  }

  // optional int64 level = 5;
  let $level = message["level"];
  if ($level !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $level);
  }

  // optional GiftPackStatus status = 6;
  let $status = message["status"];
  if ($status !== undefined) {
    writeVarint32(bb, 48);
    writeVarint32(bb, encodeGiftPackStatus[$status]);
  }

  // optional int64 trigger_time = 7;
  let $trigger_time = message["trigger_time"];
  if ($trigger_time !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, $trigger_time);
  }

  // optional int64 expire_time = 8;
  let $expire_time = message["expire_time"];
  if ($expire_time !== undefined) {
    writeVarint32(bb, 64);
    writeVarint64(bb, $expire_time);
  }

  // optional int64 cooldown_end_time = 9;
  let $cooldown_end_time = message["cooldown_end_time"];
  if ($cooldown_end_time !== undefined) {
    writeVarint32(bb, 72);
    writeVarint64(bb, $cooldown_end_time);
  }

  // optional bool entry_visible = 10;
  let $entry_visible = message["entry_visible"];
  if ($entry_visible !== undefined) {
    writeVarint32(bb, 80);
    writeByte(bb, $entry_visible ? 1 : 0);
  }

  // optional GiftExpireReason expire_reason = 11;
  let $expire_reason = message["expire_reason"];
  if ($expire_reason !== undefined) {
    writeVarint32(bb, 88);
    writeVarint32(bb, encodeGiftExpireReason[$expire_reason]);
  }

  // optional int64 purchase_time = 12;
  let $purchase_time = message["purchase_time"];
  if ($purchase_time !== undefined) {
    writeVarint32(bb, 96);
    writeVarint64(bb, $purchase_time);
  }

  // optional string bill_no = 13;
  let $bill_no = message["bill_no"];
  if ($bill_no !== undefined) {
    writeVarint32(bb, 106);
    writeString(bb, $bill_no);
  }

  // optional bool popup_available = 14;
  let $popup_available = message["popup_available"];
  if ($popup_available !== undefined) {
    writeVarint32(bb, 112);
    writeByte(bb, $popup_available ? 1 : 0);
  }

  // optional int64 popup_remaining_time = 15;
  let $popup_remaining_time = message["popup_remaining_time"];
  if ($popup_remaining_time !== undefined) {
    writeVarint32(bb, 120);
    writeVarint64(bb, $popup_remaining_time);
  }

  // optional int64 cooldown_remaining_time = 16;
  let $cooldown_remaining_time = message["cooldown_remaining_time"];
  if ($cooldown_remaining_time !== undefined) {
    writeVarint32(bb, 128);
    writeVarint64(bb, $cooldown_remaining_time);
  }

  // optional bool low_tier_purchasable = 17;
  let $low_tier_purchasable = message["low_tier_purchasable"];
  if ($low_tier_purchasable !== undefined) {
    writeVarint32(bb, 136);
    writeByte(bb, $low_tier_purchasable ? 1 : 0);
  }
}

// oxfmt-ignore
export function decodeGiftPackState(binary: Uint8Array): GiftPackState {
  return _decodeGiftPackState(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeGiftPackState(bb: ByteBuffer): GiftPackState {
  let message: GiftPackState = {} as GiftPackState;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional string instance_id = 1;
      case 1: {
        message["instance_id"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional int64 config_id = 2;
      case 2: {
        message["config_id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional GiftPackKind kind = 3;
      case 3: {
        message["kind"] = decodeGiftPackKind[readVarint32(bb)];
        break;
      }

      // optional GiftPackTier tier = 4;
      case 4: {
        message["tier"] = decodeGiftPackTier[readVarint32(bb)];
        break;
      }

      // optional int64 level = 5;
      case 5: {
        message["level"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional GiftPackStatus status = 6;
      case 6: {
        message["status"] = decodeGiftPackStatus[readVarint32(bb)];
        break;
      }

      // optional int64 trigger_time = 7;
      case 7: {
        message["trigger_time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 expire_time = 8;
      case 8: {
        message["expire_time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 cooldown_end_time = 9;
      case 9: {
        message["cooldown_end_time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional bool entry_visible = 10;
      case 10: {
        message["entry_visible"] = !!readByte(bb);
        break;
      }

      // optional GiftExpireReason expire_reason = 11;
      case 11: {
        message["expire_reason"] = decodeGiftExpireReason[readVarint32(bb)];
        break;
      }

      // optional int64 purchase_time = 12;
      case 12: {
        message["purchase_time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional string bill_no = 13;
      case 13: {
        message["bill_no"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional bool popup_available = 14;
      case 14: {
        message["popup_available"] = !!readByte(bb);
        break;
      }

      // optional int64 popup_remaining_time = 15;
      case 15: {
        message["popup_remaining_time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 cooldown_remaining_time = 16;
      case 16: {
        message["cooldown_remaining_time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional bool low_tier_purchasable = 17;
      case 17: {
        message["low_tier_purchasable"] = !!readByte(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface GiftInfiniteState {
  activity_id?: Long;
  season?: Long;
  status?: GiftInfiniteStatus;
  start_time?: Long;
  end_time?: Long;
  remaining_time?: Long;
  entry_visible?: boolean;
  config_id?: Long;
  group?: Long;
  loop_count?: Long;
  node_type?: GiftInfiniteNodeType;
  free_index?: Long;
  instance_id?: string;
}

// oxfmt-ignore
export function encodeGiftInfiniteState(message: GiftInfiniteState): Uint8Array {
  let bb = popByteBuffer();
  _encodeGiftInfiniteState(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeGiftInfiniteState(message: GiftInfiniteState, bb: ByteBuffer): void {
  // optional int64 activity_id = 1;
  let $activity_id = message["activity_id"];
  if ($activity_id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $activity_id);
  }

  // optional int64 season = 2;
  let $season = message["season"];
  if ($season !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $season);
  }

  // optional GiftInfiniteStatus status = 3;
  let $status = message["status"];
  if ($status !== undefined) {
    writeVarint32(bb, 24);
    writeVarint32(bb, encodeGiftInfiniteStatus[$status]);
  }

  // optional int64 start_time = 4;
  let $start_time = message["start_time"];
  if ($start_time !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $start_time);
  }

  // optional int64 end_time = 5;
  let $end_time = message["end_time"];
  if ($end_time !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $end_time);
  }

  // optional int64 remaining_time = 6;
  let $remaining_time = message["remaining_time"];
  if ($remaining_time !== undefined) {
    writeVarint32(bb, 48);
    writeVarint64(bb, $remaining_time);
  }

  // optional bool entry_visible = 7;
  let $entry_visible = message["entry_visible"];
  if ($entry_visible !== undefined) {
    writeVarint32(bb, 56);
    writeByte(bb, $entry_visible ? 1 : 0);
  }

  // optional int64 config_id = 8;
  let $config_id = message["config_id"];
  if ($config_id !== undefined) {
    writeVarint32(bb, 64);
    writeVarint64(bb, $config_id);
  }

  // optional int64 group = 9;
  let $group = message["group"];
  if ($group !== undefined) {
    writeVarint32(bb, 72);
    writeVarint64(bb, $group);
  }

  // optional int64 loop_count = 10;
  let $loop_count = message["loop_count"];
  if ($loop_count !== undefined) {
    writeVarint32(bb, 80);
    writeVarint64(bb, $loop_count);
  }

  // optional GiftInfiniteNodeType node_type = 11;
  let $node_type = message["node_type"];
  if ($node_type !== undefined) {
    writeVarint32(bb, 88);
    writeVarint32(bb, encodeGiftInfiniteNodeType[$node_type]);
  }

  // optional int64 free_index = 12;
  let $free_index = message["free_index"];
  if ($free_index !== undefined) {
    writeVarint32(bb, 96);
    writeVarint64(bb, $free_index);
  }

  // optional string instance_id = 13;
  let $instance_id = message["instance_id"];
  if ($instance_id !== undefined) {
    writeVarint32(bb, 106);
    writeString(bb, $instance_id);
  }
}

// oxfmt-ignore
export function decodeGiftInfiniteState(binary: Uint8Array): GiftInfiniteState {
  return _decodeGiftInfiniteState(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeGiftInfiniteState(bb: ByteBuffer): GiftInfiniteState {
  let message: GiftInfiniteState = {} as GiftInfiniteState;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 activity_id = 1;
      case 1: {
        message["activity_id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 season = 2;
      case 2: {
        message["season"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional GiftInfiniteStatus status = 3;
      case 3: {
        message["status"] = decodeGiftInfiniteStatus[readVarint32(bb)];
        break;
      }

      // optional int64 start_time = 4;
      case 4: {
        message["start_time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 end_time = 5;
      case 5: {
        message["end_time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 remaining_time = 6;
      case 6: {
        message["remaining_time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional bool entry_visible = 7;
      case 7: {
        message["entry_visible"] = !!readByte(bb);
        break;
      }

      // optional int64 config_id = 8;
      case 8: {
        message["config_id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 group = 9;
      case 9: {
        message["group"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 loop_count = 10;
      case 10: {
        message["loop_count"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional GiftInfiniteNodeType node_type = 11;
      case 11: {
        message["node_type"] = decodeGiftInfiniteNodeType[readVarint32(bb)];
        break;
      }

      // optional int64 free_index = 12;
      case 12: {
        message["free_index"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional string instance_id = 13;
      case 13: {
        message["instance_id"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface ServerConfigShowRes {
  id?: Long;
  value?: string;
  open?: Long;
  cate?: string;
  url?: string;
  load?: Long;
}

// oxfmt-ignore
export function encodeServerConfigShowRes(message: ServerConfigShowRes): Uint8Array {
  let bb = popByteBuffer();
  _encodeServerConfigShowRes(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeServerConfigShowRes(message: ServerConfigShowRes, bb: ByteBuffer): void {
  // optional int64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional string value = 2;
  let $value = message["value"];
  if ($value !== undefined) {
    writeVarint32(bb, 18);
    writeString(bb, $value);
  }

  // optional int64 open = 3;
  let $open = message["open"];
  if ($open !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $open);
  }

  // optional string cate = 4;
  let $cate = message["cate"];
  if ($cate !== undefined) {
    writeVarint32(bb, 34);
    writeString(bb, $cate);
  }

  // optional string url = 5;
  let $url = message["url"];
  if ($url !== undefined) {
    writeVarint32(bb, 42);
    writeString(bb, $url);
  }

  // optional int64 load = 6;
  let $load = message["load"];
  if ($load !== undefined) {
    writeVarint32(bb, 48);
    writeVarint64(bb, $load);
  }
}

// oxfmt-ignore
export function decodeServerConfigShowRes(binary: Uint8Array): ServerConfigShowRes {
  return _decodeServerConfigShowRes(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeServerConfigShowRes(bb: ByteBuffer): ServerConfigShowRes {
  let message: ServerConfigShowRes = {} as ServerConfigShowRes;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional string value = 2;
      case 2: {
        message["value"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional int64 open = 3;
      case 3: {
        message["open"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional string cate = 4;
      case 4: {
        message["cate"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional string url = 5;
      case 5: {
        message["url"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional int64 load = 6;
      case 6: {
        message["load"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface DailyRewardShowRes {
  id?: Long;
  type?: Long;
  point?: Long;
  reward?: ItemInfo[];
  show_reward?: Long;
  show_number?: Long;
}

// oxfmt-ignore
export function encodeDailyRewardShowRes(message: DailyRewardShowRes): Uint8Array {
  let bb = popByteBuffer();
  _encodeDailyRewardShowRes(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeDailyRewardShowRes(message: DailyRewardShowRes, bb: ByteBuffer): void {
  // optional int64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional int64 type = 2;
  let $type = message["type"];
  if ($type !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $type);
  }

  // optional int64 point = 3;
  let $point = message["point"];
  if ($point !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $point);
  }

  // repeated ItemInfo reward = 4;
  let array$reward = message["reward"];
  if (array$reward !== undefined) {
    for (let value of array$reward) {
      writeVarint32(bb, 34);
      let nested = popByteBuffer();
      _encodeItemInfo(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 show_reward = 5;
  let $show_reward = message["show_reward"];
  if ($show_reward !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $show_reward);
  }

  // optional int64 show_number = 6;
  let $show_number = message["show_number"];
  if ($show_number !== undefined) {
    writeVarint32(bb, 48);
    writeVarint64(bb, $show_number);
  }
}

// oxfmt-ignore
export function decodeDailyRewardShowRes(binary: Uint8Array): DailyRewardShowRes {
  return _decodeDailyRewardShowRes(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeDailyRewardShowRes(bb: ByteBuffer): DailyRewardShowRes {
  let message: DailyRewardShowRes = {} as DailyRewardShowRes;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 type = 2;
      case 2: {
        message["type"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 point = 3;
      case 3: {
        message["point"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated ItemInfo reward = 4;
      case 4: {
        let limit = pushTemporaryLength(bb);
        let values = message["reward"] || (message["reward"] = []);
        values.push(_decodeItemInfo(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 show_reward = 5;
      case 5: {
        message["show_reward"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 show_number = 6;
      case 6: {
        message["show_number"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface FogItemShowRes {
  id?: Long;
  name?: string;
  desc?: string;
  res?: Long;
  point?: Long;
  series?: Long;
}

// oxfmt-ignore
export function encodeFogItemShowRes(message: FogItemShowRes): Uint8Array {
  let bb = popByteBuffer();
  _encodeFogItemShowRes(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeFogItemShowRes(message: FogItemShowRes, bb: ByteBuffer): void {
  // optional int64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional string name = 2;
  let $name = message["name"];
  if ($name !== undefined) {
    writeVarint32(bb, 18);
    writeString(bb, $name);
  }

  // optional string desc = 3;
  let $desc = message["desc"];
  if ($desc !== undefined) {
    writeVarint32(bb, 26);
    writeString(bb, $desc);
  }

  // optional int64 res = 4;
  let $res = message["res"];
  if ($res !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $res);
  }

  // optional int64 point = 5;
  let $point = message["point"];
  if ($point !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $point);
  }

  // optional int64 series = 6;
  let $series = message["series"];
  if ($series !== undefined) {
    writeVarint32(bb, 48);
    writeVarint64(bb, $series);
  }
}

// oxfmt-ignore
export function decodeFogItemShowRes(binary: Uint8Array): FogItemShowRes {
  return _decodeFogItemShowRes(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeFogItemShowRes(bb: ByteBuffer): FogItemShowRes {
  let message: FogItemShowRes = {} as FogItemShowRes;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional string name = 2;
      case 2: {
        message["name"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional string desc = 3;
      case 3: {
        message["desc"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional int64 res = 4;
      case 4: {
        message["res"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 point = 5;
      case 5: {
        message["point"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 series = 6;
      case 6: {
        message["series"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface ConfigShowRes {
  bubble?: BubbleConfigShowRes[];
  global?: GlobalConfigShowRes[];
  task?: DayTaskConfigShowRes[];
  gift?: GiftConfigShowRes[];
  server?: ServerConfigShowRes[];
  daily_reward?: DailyRewardShowRes[];
  fog_item?: FogItemShowRes[];
  card_resource?: CardResourceConfigShowRes;
  linetask_max?: string;
  ad_max?: number;
  gift_stack?: GiftStackConfigShowRes[];
  ad_bubble?: number;
  ad_speedup?: number;
}

// oxfmt-ignore
export function encodeConfigShowRes(message: ConfigShowRes): Uint8Array {
  let bb = popByteBuffer();
  _encodeConfigShowRes(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeConfigShowRes(message: ConfigShowRes, bb: ByteBuffer): void {
  // repeated BubbleConfigShowRes bubble = 1;
  let array$bubble = message["bubble"];
  if (array$bubble !== undefined) {
    for (let value of array$bubble) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeBubbleConfigShowRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated GlobalConfigShowRes global = 2;
  let array$global = message["global"];
  if (array$global !== undefined) {
    for (let value of array$global) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeGlobalConfigShowRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated DayTaskConfigShowRes task = 3;
  let array$task = message["task"];
  if (array$task !== undefined) {
    for (let value of array$task) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeDayTaskConfigShowRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated GiftConfigShowRes gift = 4;
  let array$gift = message["gift"];
  if (array$gift !== undefined) {
    for (let value of array$gift) {
      writeVarint32(bb, 34);
      let nested = popByteBuffer();
      _encodeGiftConfigShowRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated ServerConfigShowRes server = 5;
  let array$server = message["server"];
  if (array$server !== undefined) {
    for (let value of array$server) {
      writeVarint32(bb, 42);
      let nested = popByteBuffer();
      _encodeServerConfigShowRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated DailyRewardShowRes daily_reward = 6;
  let array$daily_reward = message["daily_reward"];
  if (array$daily_reward !== undefined) {
    for (let value of array$daily_reward) {
      writeVarint32(bb, 50);
      let nested = popByteBuffer();
      _encodeDailyRewardShowRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated FogItemShowRes fog_item = 7;
  let array$fog_item = message["fog_item"];
  if (array$fog_item !== undefined) {
    for (let value of array$fog_item) {
      writeVarint32(bb, 58);
      let nested = popByteBuffer();
      _encodeFogItemShowRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional CardResourceConfigShowRes card_resource = 8;
  let $card_resource = message["card_resource"];
  if ($card_resource !== undefined) {
    writeVarint32(bb, 66);
    let nested = popByteBuffer();
    _encodeCardResourceConfigShowRes($card_resource, nested);
    writeVarint32(bb, nested["limit"]);
    writeByteBuffer(bb, nested);
    pushByteBuffer(nested);
  }

  // optional string linetask_max = 9;
  let $linetask_max = message["linetask_max"];
  if ($linetask_max !== undefined) {
    writeVarint32(bb, 74);
    writeString(bb, $linetask_max);
  }

  // optional int32 ad_max = 11;
  let $ad_max = message["ad_max"];
  if ($ad_max !== undefined) {
    writeVarint32(bb, 88);
    writeVarint64(bb, intToLong($ad_max));
  }

  // repeated GiftStackConfigShowRes gift_stack = 12;
  let array$gift_stack = message["gift_stack"];
  if (array$gift_stack !== undefined) {
    for (let value of array$gift_stack) {
      writeVarint32(bb, 98);
      let nested = popByteBuffer();
      _encodeGiftStackConfigShowRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int32 ad_bubble = 13;
  let $ad_bubble = message["ad_bubble"];
  if ($ad_bubble !== undefined) {
    writeVarint32(bb, 104);
    writeVarint64(bb, intToLong($ad_bubble));
  }

  // optional int32 ad_speedup = 14;
  let $ad_speedup = message["ad_speedup"];
  if ($ad_speedup !== undefined) {
    writeVarint32(bb, 112);
    writeVarint64(bb, intToLong($ad_speedup));
  }
}

// oxfmt-ignore
export function decodeConfigShowRes(binary: Uint8Array): ConfigShowRes {
  return _decodeConfigShowRes(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeConfigShowRes(bb: ByteBuffer): ConfigShowRes {
  let message: ConfigShowRes = {} as ConfigShowRes;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated BubbleConfigShowRes bubble = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["bubble"] || (message["bubble"] = []);
        values.push(_decodeBubbleConfigShowRes(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated GlobalConfigShowRes global = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["global"] || (message["global"] = []);
        values.push(_decodeGlobalConfigShowRes(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated DayTaskConfigShowRes task = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["task"] || (message["task"] = []);
        values.push(_decodeDayTaskConfigShowRes(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated GiftConfigShowRes gift = 4;
      case 4: {
        let limit = pushTemporaryLength(bb);
        let values = message["gift"] || (message["gift"] = []);
        values.push(_decodeGiftConfigShowRes(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated ServerConfigShowRes server = 5;
      case 5: {
        let limit = pushTemporaryLength(bb);
        let values = message["server"] || (message["server"] = []);
        values.push(_decodeServerConfigShowRes(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated DailyRewardShowRes daily_reward = 6;
      case 6: {
        let limit = pushTemporaryLength(bb);
        let values = message["daily_reward"] || (message["daily_reward"] = []);
        values.push(_decodeDailyRewardShowRes(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated FogItemShowRes fog_item = 7;
      case 7: {
        let limit = pushTemporaryLength(bb);
        let values = message["fog_item"] || (message["fog_item"] = []);
        values.push(_decodeFogItemShowRes(bb));
        bb["limit"] = limit;
        break;
      }

      // optional CardResourceConfigShowRes card_resource = 8;
      case 8: {
        let limit = pushTemporaryLength(bb);
        message["card_resource"] = _decodeCardResourceConfigShowRes(bb);
        bb["limit"] = limit;
        break;
      }

      // optional string linetask_max = 9;
      case 9: {
        message["linetask_max"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional int32 ad_max = 11;
      case 11: {
        message["ad_max"] = readVarint32(bb);
        break;
      }

      // repeated GiftStackConfigShowRes gift_stack = 12;
      case 12: {
        let limit = pushTemporaryLength(bb);
        let values = message["gift_stack"] || (message["gift_stack"] = []);
        values.push(_decodeGiftStackConfigShowRes(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int32 ad_bubble = 13;
      case 13: {
        message["ad_bubble"] = readVarint32(bb);
        break;
      }

      // optional int32 ad_speedup = 14;
      case 14: {
        message["ad_speedup"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_Ping_Req {
}

// oxfmt-ignore
export function encodeC2S_Ping_Req(message: C2S_Ping_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_Ping_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_Ping_Req(_message: C2S_Ping_Req, _bb: ByteBuffer): void {}

// oxfmt-ignore
export function decodeC2S_Ping_Req(binary: Uint8Array): C2S_Ping_Req {
  return _decodeC2S_Ping_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_Ping_Req(bb: ByteBuffer): C2S_Ping_Req {
  let message: C2S_Ping_Req = {} as C2S_Ping_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_Pong_Res {
  time?: Long;
}

// oxfmt-ignore
export function encodeS2C_Pong_Res(message: S2C_Pong_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_Pong_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_Pong_Res(message: S2C_Pong_Res, bb: ByteBuffer): void {
  // optional int64 time = 1;
  let $time = message["time"];
  if ($time !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $time);
  }
}

// oxfmt-ignore
export function decodeS2C_Pong_Res(binary: Uint8Array): S2C_Pong_Res {
  return _decodeS2C_Pong_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_Pong_Res(bb: ByteBuffer): S2C_Pong_Res {
  let message: S2C_Pong_Res = {} as S2C_Pong_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 time = 1;
      case 1: {
        message["time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_EnterGame_Req {
  token?: string;
}

// oxfmt-ignore
export function encodeC2S_EnterGame_Req(message: C2S_EnterGame_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_EnterGame_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_EnterGame_Req(message: C2S_EnterGame_Req, bb: ByteBuffer): void {
  // optional string token = 1;
  let $token = message["token"];
  if ($token !== undefined) {
    writeVarint32(bb, 10);
    writeString(bb, $token);
  }
}

// oxfmt-ignore
export function decodeC2S_EnterGame_Req(binary: Uint8Array): C2S_EnterGame_Req {
  return _decodeC2S_EnterGame_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_EnterGame_Req(bb: ByteBuffer): C2S_EnterGame_Req {
  let message: C2S_EnterGame_Req = {} as C2S_EnterGame_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional string token = 1;
      case 1: {
        message["token"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_EnterGame_Res {
  result?: EServer;
  config?: ConfigShowRes;
}

// oxfmt-ignore
export function encodeS2C_EnterGame_Res(message: S2C_EnterGame_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_EnterGame_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_EnterGame_Res(message: S2C_EnterGame_Res, bb: ByteBuffer): void {
  // optional EServer result = 1;
  let $result = message["result"];
  if ($result !== undefined) {
    writeVarint32(bb, 8);
    writeVarint32(bb, encodeEServer[$result]);
  }

  // optional ConfigShowRes config = 2;
  let $config = message["config"];
  if ($config !== undefined) {
    writeVarint32(bb, 18);
    let nested = popByteBuffer();
    _encodeConfigShowRes($config, nested);
    writeVarint32(bb, nested["limit"]);
    writeByteBuffer(bb, nested);
    pushByteBuffer(nested);
  }
}

// oxfmt-ignore
export function decodeS2C_EnterGame_Res(binary: Uint8Array): S2C_EnterGame_Res {
  return _decodeS2C_EnterGame_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_EnterGame_Res(bb: ByteBuffer): S2C_EnterGame_Res {
  let message: S2C_EnterGame_Res = {} as S2C_EnterGame_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional EServer result = 1;
      case 1: {
        message["result"] = decodeEServer[readVarint32(bb)];
        break;
      }

      // optional ConfigShowRes config = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        message["config"] = _decodeConfigShowRes(bb);
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface ChessBaseData {
  id?: Long;
  gitemid?: Long;
  num?: Long;
  guid?: Long;
  end_time?: Long;
  state?: Long;
  type?: Long;
}

// oxfmt-ignore
export function encodeChessBaseData(message: ChessBaseData): Uint8Array {
  let bb = popByteBuffer();
  _encodeChessBaseData(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeChessBaseData(message: ChessBaseData, bb: ByteBuffer): void {
  // optional uint64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional uint64 gitemid = 2;
  let $gitemid = message["gitemid"];
  if ($gitemid !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $gitemid);
  }

  // optional int64 num = 3;
  let $num = message["num"];
  if ($num !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $num);
  }

  // optional uint64 guid = 4;
  let $guid = message["guid"];
  if ($guid !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $guid);
  }

  // optional int64 end_time = 5;
  let $end_time = message["end_time"];
  if ($end_time !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $end_time);
  }

  // optional uint64 state = 6;
  let $state = message["state"];
  if ($state !== undefined) {
    writeVarint32(bb, 48);
    writeVarint64(bb, $state);
  }

  // optional uint64 type = 7;
  let $type = message["type"];
  if ($type !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, $type);
  }
}

// oxfmt-ignore
export function decodeChessBaseData(binary: Uint8Array): ChessBaseData {
  return _decodeChessBaseData(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeChessBaseData(bb: ByteBuffer): ChessBaseData {
  let message: ChessBaseData = {} as ChessBaseData;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 gitemid = 2;
      case 2: {
        message["gitemid"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional int64 num = 3;
      case 3: {
        message["num"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional uint64 guid = 4;
      case 4: {
        message["guid"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional int64 end_time = 5;
      case 5: {
        message["end_time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional uint64 state = 6;
      case 6: {
        message["state"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 type = 7;
      case 7: {
        message["type"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface RewardData {
  id?: Long;
  num?: Long;
  gitemid?: Long;
  guid?: Long;
}

// oxfmt-ignore
export function encodeRewardData(message: RewardData): Uint8Array {
  let bb = popByteBuffer();
  _encodeRewardData(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeRewardData(message: RewardData, bb: ByteBuffer): void {
  // optional int64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional int64 num = 2;
  let $num = message["num"];
  if ($num !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $num);
  }

  // optional int64 gitemid = 3;
  let $gitemid = message["gitemid"];
  if ($gitemid !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $gitemid);
  }

  // optional int64 guid = 4;
  let $guid = message["guid"];
  if ($guid !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $guid);
  }
}

// oxfmt-ignore
export function decodeRewardData(binary: Uint8Array): RewardData {
  return _decodeRewardData(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeRewardData(bb: ByteBuffer): RewardData {
  let message: RewardData = {} as RewardData;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 num = 2;
      case 2: {
        message["num"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 gitemid = 3;
      case 3: {
        message["gitemid"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 guid = 4;
      case 4: {
        message["guid"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface BillData {
  bill_id?: Long;
}

// oxfmt-ignore
export function encodeBillData(message: BillData): Uint8Array {
  let bb = popByteBuffer();
  _encodeBillData(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeBillData(message: BillData, bb: ByteBuffer): void {
  // optional int64 bill_id = 1;
  let $bill_id = message["bill_id"];
  if ($bill_id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $bill_id);
  }
}

// oxfmt-ignore
export function decodeBillData(binary: Uint8Array): BillData {
  return _decodeBillData(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeBillData(bb: ByteBuffer): BillData {
  let message: BillData = {} as BillData;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 bill_id = 1;
      case 1: {
        message["bill_id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface MenuDataInfoRes {
  bills?: BillData[];
  show_reward?: RewardData[];
  chess_reward?: Long[];
  guid?: Long;
  type?: Long;
  avatar?: Long;
  smile?: Long;
  end_time?: Long;
  id?: Long;
}

// oxfmt-ignore
export function encodeMenuDataInfoRes(message: MenuDataInfoRes): Uint8Array {
  let bb = popByteBuffer();
  _encodeMenuDataInfoRes(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeMenuDataInfoRes(message: MenuDataInfoRes, bb: ByteBuffer): void {
  // repeated BillData bills = 1;
  let array$bills = message["bills"];
  if (array$bills !== undefined) {
    for (let value of array$bills) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeBillData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated RewardData show_reward = 2;
  let array$show_reward = message["show_reward"];
  if (array$show_reward !== undefined) {
    for (let value of array$show_reward) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated int64 chess_reward = 3;
  let array$chess_reward = message["chess_reward"];
  if (array$chess_reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$chess_reward) {
      writeVarint64(packed, value);
    }
    writeVarint32(bb, 26);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int64 guid = 4;
  let $guid = message["guid"];
  if ($guid !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $guid);
  }

  // optional int64 type = 5;
  let $type = message["type"];
  if ($type !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $type);
  }

  // optional int64 avatar = 6;
  let $avatar = message["avatar"];
  if ($avatar !== undefined) {
    writeVarint32(bb, 48);
    writeVarint64(bb, $avatar);
  }

  // optional int64 smile = 7;
  let $smile = message["smile"];
  if ($smile !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, $smile);
  }

  // optional int64 end_time = 8;
  let $end_time = message["end_time"];
  if ($end_time !== undefined) {
    writeVarint32(bb, 64);
    writeVarint64(bb, $end_time);
  }

  // optional int64 id = 9;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 72);
    writeVarint64(bb, $id);
  }
}

// oxfmt-ignore
export function decodeMenuDataInfoRes(binary: Uint8Array): MenuDataInfoRes {
  return _decodeMenuDataInfoRes(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeMenuDataInfoRes(bb: ByteBuffer): MenuDataInfoRes {
  let message: MenuDataInfoRes = {} as MenuDataInfoRes;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated BillData bills = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["bills"] || (message["bills"] = []);
        values.push(_decodeBillData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated RewardData show_reward = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_reward"] || (message["show_reward"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated int64 chess_reward = 3;
      case 3: {
        let values = message["chess_reward"] || (message["chess_reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint64(bb, /* unsigned */ false));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint64(bb, /* unsigned */ false));
        }
        break;
      }

      // optional int64 guid = 4;
      case 4: {
        message["guid"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 type = 5;
      case 5: {
        message["type"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 avatar = 6;
      case 6: {
        message["avatar"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 smile = 7;
      case 7: {
        message["smile"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 end_time = 8;
      case 8: {
        message["end_time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 id = 9;
      case 9: {
        message["id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface StoreBaseData {
  id?: Long;
  gitemid?: Long;
  num?: Long;
  guid?: Long;
  end_time?: Long;
  index?: Long;
}

// oxfmt-ignore
export function encodeStoreBaseData(message: StoreBaseData): Uint8Array {
  let bb = popByteBuffer();
  _encodeStoreBaseData(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeStoreBaseData(message: StoreBaseData, bb: ByteBuffer): void {
  // optional uint64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional uint64 gitemid = 2;
  let $gitemid = message["gitemid"];
  if ($gitemid !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $gitemid);
  }

  // optional uint64 num = 3;
  let $num = message["num"];
  if ($num !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $num);
  }

  // optional uint64 guid = 4;
  let $guid = message["guid"];
  if ($guid !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $guid);
  }

  // optional int64 end_time = 5;
  let $end_time = message["end_time"];
  if ($end_time !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $end_time);
  }

  // optional uint64 index = 6;
  let $index = message["index"];
  if ($index !== undefined) {
    writeVarint32(bb, 48);
    writeVarint64(bb, $index);
  }
}

// oxfmt-ignore
export function decodeStoreBaseData(binary: Uint8Array): StoreBaseData {
  return _decodeStoreBaseData(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeStoreBaseData(bb: ByteBuffer): StoreBaseData {
  let message: StoreBaseData = {} as StoreBaseData;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 gitemid = 2;
      case 2: {
        message["gitemid"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 num = 3;
      case 3: {
        message["num"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 guid = 4;
      case 4: {
        message["guid"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional int64 end_time = 5;
      case 5: {
        message["end_time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional uint64 index = 6;
      case 6: {
        message["index"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_StatePatch_Notify {
  request_id?: string;
  server_seq?: Long;
  need_refresh?: boolean;
  items?: ChessBaseData[];
  maps?: ChessBaseData[];
  bag_id?: string;
  bag_count?: string;
  store?: StoreBaseData[];
  store_count?: Long;
  menus?: MenuDataInfoRes[];
  card_id?: string;
  card_bag_count?: string;
  gift_info?: S2C_GiftInfo_Res;
  gift_infinite?: GiftInfiniteState;
}

// oxfmt-ignore
export function encodeS2C_StatePatch_Notify(message: S2C_StatePatch_Notify): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_StatePatch_Notify(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_StatePatch_Notify(message: S2C_StatePatch_Notify, bb: ByteBuffer): void {
  // optional string request_id = 1;
  let $request_id = message["request_id"];
  if ($request_id !== undefined) {
    writeVarint32(bb, 10);
    writeString(bb, $request_id);
  }

  // optional uint64 server_seq = 2;
  let $server_seq = message["server_seq"];
  if ($server_seq !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $server_seq);
  }

  // optional bool need_refresh = 3;
  let $need_refresh = message["need_refresh"];
  if ($need_refresh !== undefined) {
    writeVarint32(bb, 24);
    writeByte(bb, $need_refresh ? 1 : 0);
  }

  // repeated ChessBaseData items = 4;
  let array$items = message["items"];
  if (array$items !== undefined) {
    for (let value of array$items) {
      writeVarint32(bb, 34);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated ChessBaseData maps = 5;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 42);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional string bag_id = 7;
  let $bag_id = message["bag_id"];
  if ($bag_id !== undefined) {
    writeVarint32(bb, 58);
    writeString(bb, $bag_id);
  }

  // optional string bag_count = 8;
  let $bag_count = message["bag_count"];
  if ($bag_count !== undefined) {
    writeVarint32(bb, 66);
    writeString(bb, $bag_count);
  }

  // repeated StoreBaseData store = 9;
  let array$store = message["store"];
  if (array$store !== undefined) {
    for (let value of array$store) {
      writeVarint32(bb, 74);
      let nested = popByteBuffer();
      _encodeStoreBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional uint64 store_count = 10;
  let $store_count = message["store_count"];
  if ($store_count !== undefined) {
    writeVarint32(bb, 80);
    writeVarint64(bb, $store_count);
  }

  // repeated MenuDataInfoRes menus = 11;
  let array$menus = message["menus"];
  if (array$menus !== undefined) {
    for (let value of array$menus) {
      writeVarint32(bb, 90);
      let nested = popByteBuffer();
      _encodeMenuDataInfoRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional string card_id = 13;
  let $card_id = message["card_id"];
  if ($card_id !== undefined) {
    writeVarint32(bb, 106);
    writeString(bb, $card_id);
  }

  // optional string card_bag_count = 14;
  let $card_bag_count = message["card_bag_count"];
  if ($card_bag_count !== undefined) {
    writeVarint32(bb, 114);
    writeString(bb, $card_bag_count);
  }

  // optional S2C_GiftInfo_Res gift_info = 15;
  let $gift_info = message["gift_info"];
  if ($gift_info !== undefined) {
    writeVarint32(bb, 122);
    let nested = popByteBuffer();
    _encodeS2C_GiftInfo_Res($gift_info, nested);
    writeVarint32(bb, nested["limit"]);
    writeByteBuffer(bb, nested);
    pushByteBuffer(nested);
  }

  // optional GiftInfiniteState gift_infinite = 16;
  let $gift_infinite = message["gift_infinite"];
  if ($gift_infinite !== undefined) {
    writeVarint32(bb, 130);
    let nested = popByteBuffer();
    _encodeGiftInfiniteState($gift_infinite, nested);
    writeVarint32(bb, nested["limit"]);
    writeByteBuffer(bb, nested);
    pushByteBuffer(nested);
  }
}

// oxfmt-ignore
export function decodeS2C_StatePatch_Notify(binary: Uint8Array): S2C_StatePatch_Notify {
  return _decodeS2C_StatePatch_Notify(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_StatePatch_Notify(bb: ByteBuffer): S2C_StatePatch_Notify {
  let message: S2C_StatePatch_Notify = {} as S2C_StatePatch_Notify;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional string request_id = 1;
      case 1: {
        message["request_id"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional uint64 server_seq = 2;
      case 2: {
        message["server_seq"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional bool need_refresh = 3;
      case 3: {
        message["need_refresh"] = !!readByte(bb);
        break;
      }

      // repeated ChessBaseData items = 4;
      case 4: {
        let limit = pushTemporaryLength(bb);
        let values = message["items"] || (message["items"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated ChessBaseData maps = 5;
      case 5: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional string bag_id = 7;
      case 7: {
        message["bag_id"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional string bag_count = 8;
      case 8: {
        message["bag_count"] = readString(bb, readVarint32(bb));
        break;
      }

      // repeated StoreBaseData store = 9;
      case 9: {
        let limit = pushTemporaryLength(bb);
        let values = message["store"] || (message["store"] = []);
        values.push(_decodeStoreBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional uint64 store_count = 10;
      case 10: {
        message["store_count"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // repeated MenuDataInfoRes menus = 11;
      case 11: {
        let limit = pushTemporaryLength(bb);
        let values = message["menus"] || (message["menus"] = []);
        values.push(_decodeMenuDataInfoRes(bb));
        bb["limit"] = limit;
        break;
      }

      // optional string card_id = 13;
      case 13: {
        message["card_id"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional string card_bag_count = 14;
      case 14: {
        message["card_bag_count"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional S2C_GiftInfo_Res gift_info = 15;
      case 15: {
        let limit = pushTemporaryLength(bb);
        message["gift_info"] = _decodeS2C_GiftInfo_Res(bb);
        bb["limit"] = limit;
        break;
      }

      // optional GiftInfiniteState gift_infinite = 16;
      case 16: {
        let limit = pushTemporaryLength(bb);
        message["gift_infinite"] = _decodeGiftInfiniteState(bb);
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface SocketPacket {
  requestID?: string;
  route?: string;
  type?: PacketType;
  code?: Long;
  msg?: string;
  body?: Uint8Array;
}

// oxfmt-ignore
export function encodeSocketPacket(message: SocketPacket): Uint8Array {
  let bb = popByteBuffer();
  _encodeSocketPacket(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeSocketPacket(message: SocketPacket, bb: ByteBuffer): void {
  // optional string requestID = 1;
  let $requestID = message["requestID"];
  if ($requestID !== undefined) {
    writeVarint32(bb, 10);
    writeString(bb, $requestID);
  }

  // optional string route = 2;
  let $route = message["route"];
  if ($route !== undefined) {
    writeVarint32(bb, 18);
    writeString(bb, $route);
  }

  // optional PacketType type = 3;
  let $type = message["type"];
  if ($type !== undefined) {
    writeVarint32(bb, 24);
    writeVarint32(bb, encodePacketType[$type]);
  }

  // optional uint64 code = 4;
  let $code = message["code"];
  if ($code !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $code);
  }

  // optional string msg = 5;
  let $msg = message["msg"];
  if ($msg !== undefined) {
    writeVarint32(bb, 42);
    writeString(bb, $msg);
  }

  // optional bytes body = 7;
  let $body = message["body"];
  if ($body !== undefined) {
    writeVarint32(bb, 58);
    writeVarint32(bb, $body.length);

    writeBytes(bb, $body);
  }
}

// oxfmt-ignore
export function decodeSocketPacket(binary: Uint8Array): SocketPacket {
  return _decodeSocketPacket(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeSocketPacket(bb: ByteBuffer): SocketPacket {
  let message: SocketPacket = {} as SocketPacket;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional string requestID = 1;
      case 1: {
        message["requestID"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional string route = 2;
      case 2: {
        message["route"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional PacketType type = 3;
      case 3: {
        message["type"] = decodePacketType[readVarint32(bb)];
        break;
      }

      // optional uint64 code = 4;
      case 4: {
        message["code"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional string msg = 5;
      case 5: {
        message["msg"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional bytes body = 7;
      case 7: {
        message["body"] = readBytes(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_StageMove_Req {
  source?: Long;
  dest?: Long;
}

// oxfmt-ignore
export function encodeC2S_StageMove_Req(message: C2S_StageMove_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_StageMove_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_StageMove_Req(message: C2S_StageMove_Req, bb: ByteBuffer): void {
  // optional uint64 source = 2;
  let $source = message["source"];
  if ($source !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $source);
  }

  // optional uint64 dest = 3;
  let $dest = message["dest"];
  if ($dest !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $dest);
  }
}

// oxfmt-ignore
export function decodeC2S_StageMove_Req(binary: Uint8Array): C2S_StageMove_Req {
  return _decodeC2S_StageMove_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_StageMove_Req(bb: ByteBuffer): C2S_StageMove_Req {
  let message: C2S_StageMove_Req = {} as C2S_StageMove_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 source = 2;
      case 2: {
        message["source"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 dest = 3;
      case 3: {
        message["dest"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_StageMove_Res {
  show_maps?: ChessBaseData[];
  show_items?: RewardData[];
  menus?: MenuDataInfoRes[];
  pvp_count?: Long;
  item_id?: Long;
  maps?: ChessBaseData[];
}

// oxfmt-ignore
export function encodeS2C_StageMove_Res(message: S2C_StageMove_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_StageMove_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_StageMove_Res(message: S2C_StageMove_Res, bb: ByteBuffer): void {
  // repeated ChessBaseData show_maps = 1;
  let array$show_maps = message["show_maps"];
  if (array$show_maps !== undefined) {
    for (let value of array$show_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated RewardData show_items = 2;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated MenuDataInfoRes menus = 3;
  let array$menus = message["menus"];
  if (array$menus !== undefined) {
    for (let value of array$menus) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeMenuDataInfoRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 pvp_count = 4;
  let $pvp_count = message["pvp_count"];
  if ($pvp_count !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $pvp_count);
  }

  // optional int64 item_id = 5;
  let $item_id = message["item_id"];
  if ($item_id !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $item_id);
  }

  // repeated ChessBaseData maps = 6;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 50);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_StageMove_Res(binary: Uint8Array): S2C_StageMove_Res {
  return _decodeS2C_StageMove_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_StageMove_Res(bb: ByteBuffer): S2C_StageMove_Res {
  let message: S2C_StageMove_Res = {} as S2C_StageMove_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ChessBaseData show_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_maps"] || (message["show_maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated RewardData show_items = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated MenuDataInfoRes menus = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["menus"] || (message["menus"] = []);
        values.push(_decodeMenuDataInfoRes(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 pvp_count = 4;
      case 4: {
        message["pvp_count"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 item_id = 5;
      case 5: {
        message["item_id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated ChessBaseData maps = 6;
      case 6: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_StageMerge_Req {
  source?: Long;
  dest?: Long;
}

// oxfmt-ignore
export function encodeC2S_StageMerge_Req(message: C2S_StageMerge_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_StageMerge_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_StageMerge_Req(message: C2S_StageMerge_Req, bb: ByteBuffer): void {
  // optional uint64 source = 2;
  let $source = message["source"];
  if ($source !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $source);
  }

  // optional uint64 dest = 3;
  let $dest = message["dest"];
  if ($dest !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $dest);
  }
}

// oxfmt-ignore
export function decodeC2S_StageMerge_Req(binary: Uint8Array): C2S_StageMerge_Req {
  return _decodeC2S_StageMerge_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_StageMerge_Req(bb: ByteBuffer): C2S_StageMerge_Req {
  let message: C2S_StageMerge_Req = {} as C2S_StageMerge_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 source = 2;
      case 2: {
        message["source"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 dest = 3;
      case 3: {
        message["dest"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_StageMerge_Res {
  show_maps?: ChessBaseData[];
  show_items?: RewardData[];
  menus?: MenuDataInfoRes[];
  pvp_count?: Long;
  item_id?: Long;
  maps?: ChessBaseData[];
  guide?: Long;
  new_max_generator_series?: number;
  new_max_generator_anime?: number;
  mini_area_id?: number;
  drift_notify?: number;
  cake_notify?: number;
}

// oxfmt-ignore
export function encodeS2C_StageMerge_Res(message: S2C_StageMerge_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_StageMerge_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_StageMerge_Res(message: S2C_StageMerge_Res, bb: ByteBuffer): void {
  // repeated ChessBaseData show_maps = 1;
  let array$show_maps = message["show_maps"];
  if (array$show_maps !== undefined) {
    for (let value of array$show_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated RewardData show_items = 2;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated MenuDataInfoRes menus = 3;
  let array$menus = message["menus"];
  if (array$menus !== undefined) {
    for (let value of array$menus) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeMenuDataInfoRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 pvp_count = 4;
  let $pvp_count = message["pvp_count"];
  if ($pvp_count !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $pvp_count);
  }

  // optional int64 item_id = 5;
  let $item_id = message["item_id"];
  if ($item_id !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $item_id);
  }

  // repeated ChessBaseData maps = 6;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 50);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 guide = 7;
  let $guide = message["guide"];
  if ($guide !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, $guide);
  }

  // optional int32 new_max_generator_series = 8;
  let $new_max_generator_series = message["new_max_generator_series"];
  if ($new_max_generator_series !== undefined) {
    writeVarint32(bb, 64);
    writeVarint64(bb, intToLong($new_max_generator_series));
  }

  // optional int32 new_max_generator_anime = 9;
  let $new_max_generator_anime = message["new_max_generator_anime"];
  if ($new_max_generator_anime !== undefined) {
    writeVarint32(bb, 72);
    writeVarint64(bb, intToLong($new_max_generator_anime));
  }

  // optional int32 mini_area_id = 10;
  let $mini_area_id = message["mini_area_id"];
  if ($mini_area_id !== undefined) {
    writeVarint32(bb, 80);
    writeVarint64(bb, intToLong($mini_area_id));
  }

  // optional int32 drift_notify = 11;
  let $drift_notify = message["drift_notify"];
  if ($drift_notify !== undefined) {
    writeVarint32(bb, 88);
    writeVarint64(bb, intToLong($drift_notify));
  }

  // optional int32 cake_notify = 12;
  let $cake_notify = message["cake_notify"];
  if ($cake_notify !== undefined) {
    writeVarint32(bb, 96);
    writeVarint64(bb, intToLong($cake_notify));
  }
}

// oxfmt-ignore
export function decodeS2C_StageMerge_Res(binary: Uint8Array): S2C_StageMerge_Res {
  return _decodeS2C_StageMerge_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_StageMerge_Res(bb: ByteBuffer): S2C_StageMerge_Res {
  let message: S2C_StageMerge_Res = {} as S2C_StageMerge_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ChessBaseData show_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_maps"] || (message["show_maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated RewardData show_items = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated MenuDataInfoRes menus = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["menus"] || (message["menus"] = []);
        values.push(_decodeMenuDataInfoRes(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 pvp_count = 4;
      case 4: {
        message["pvp_count"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 item_id = 5;
      case 5: {
        message["item_id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated ChessBaseData maps = 6;
      case 6: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 guide = 7;
      case 7: {
        message["guide"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int32 new_max_generator_series = 8;
      case 8: {
        message["new_max_generator_series"] = readVarint32(bb);
        break;
      }

      // optional int32 new_max_generator_anime = 9;
      case 9: {
        message["new_max_generator_anime"] = readVarint32(bb);
        break;
      }

      // optional int32 mini_area_id = 10;
      case 10: {
        message["mini_area_id"] = readVarint32(bb);
        break;
      }

      // optional int32 drift_notify = 11;
      case 11: {
        message["drift_notify"] = readVarint32(bb);
        break;
      }

      // optional int32 cake_notify = 12;
      case 12: {
        message["cake_notify"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_StageBuild_Req {
  id?: Long;
  source?: Long;
  dest?: Long;
}

// oxfmt-ignore
export function encodeC2S_StageBuild_Req(message: C2S_StageBuild_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_StageBuild_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_StageBuild_Req(message: C2S_StageBuild_Req, bb: ByteBuffer): void {
  // optional uint64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional uint64 source = 2;
  let $source = message["source"];
  if ($source !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $source);
  }

  // optional uint64 dest = 3;
  let $dest = message["dest"];
  if ($dest !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $dest);
  }
}

// oxfmt-ignore
export function decodeC2S_StageBuild_Req(binary: Uint8Array): C2S_StageBuild_Req {
  return _decodeC2S_StageBuild_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_StageBuild_Req(bb: ByteBuffer): C2S_StageBuild_Req {
  let message: C2S_StageBuild_Req = {} as C2S_StageBuild_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 source = 2;
      case 2: {
        message["source"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 dest = 3;
      case 3: {
        message["dest"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_StageBuild_Res {
  show_maps?: ChessBaseData[];
  show_items?: RewardData[];
  menus?: MenuDataInfoRes[];
  air_drop_time?: Long;
  air_drop?: Long;
  maps?: ChessBaseData[];
  guide?: Long;
}

// oxfmt-ignore
export function encodeS2C_StageBuild_Res(message: S2C_StageBuild_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_StageBuild_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_StageBuild_Res(message: S2C_StageBuild_Res, bb: ByteBuffer): void {
  // repeated ChessBaseData show_maps = 1;
  let array$show_maps = message["show_maps"];
  if (array$show_maps !== undefined) {
    for (let value of array$show_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated RewardData show_items = 2;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated MenuDataInfoRes menus = 3;
  let array$menus = message["menus"];
  if (array$menus !== undefined) {
    for (let value of array$menus) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeMenuDataInfoRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 air_drop_time = 4;
  let $air_drop_time = message["air_drop_time"];
  if ($air_drop_time !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $air_drop_time);
  }

  // optional int64 air_drop = 5;
  let $air_drop = message["air_drop"];
  if ($air_drop !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $air_drop);
  }

  // repeated ChessBaseData maps = 6;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 50);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 guide = 7;
  let $guide = message["guide"];
  if ($guide !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, $guide);
  }
}

// oxfmt-ignore
export function decodeS2C_StageBuild_Res(binary: Uint8Array): S2C_StageBuild_Res {
  return _decodeS2C_StageBuild_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_StageBuild_Res(bb: ByteBuffer): S2C_StageBuild_Res {
  let message: S2C_StageBuild_Res = {} as S2C_StageBuild_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ChessBaseData show_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_maps"] || (message["show_maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated RewardData show_items = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated MenuDataInfoRes menus = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["menus"] || (message["menus"] = []);
        values.push(_decodeMenuDataInfoRes(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 air_drop_time = 4;
      case 4: {
        message["air_drop_time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 air_drop = 5;
      case 5: {
        message["air_drop"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated ChessBaseData maps = 6;
      case 6: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 guide = 7;
      case 7: {
        message["guide"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_StageBuildAuto_Req {
  id?: Long;
  source?: Long;
  dest?: string;
}

// oxfmt-ignore
export function encodeC2S_StageBuildAuto_Req(message: C2S_StageBuildAuto_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_StageBuildAuto_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_StageBuildAuto_Req(message: C2S_StageBuildAuto_Req, bb: ByteBuffer): void {
  // optional uint64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional uint64 source = 2;
  let $source = message["source"];
  if ($source !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $source);
  }

  // optional string dest = 3;
  let $dest = message["dest"];
  if ($dest !== undefined) {
    writeVarint32(bb, 26);
    writeString(bb, $dest);
  }
}

// oxfmt-ignore
export function decodeC2S_StageBuildAuto_Req(binary: Uint8Array): C2S_StageBuildAuto_Req {
  return _decodeC2S_StageBuildAuto_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_StageBuildAuto_Req(bb: ByteBuffer): C2S_StageBuildAuto_Req {
  let message: C2S_StageBuildAuto_Req = {} as C2S_StageBuildAuto_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 source = 2;
      case 2: {
        message["source"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional string dest = 3;
      case 3: {
        message["dest"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_StageBuildAuto_Res {
  show_maps?: ChessBaseData[];
  show_items?: RewardData[];
  menus?: MenuDataInfoRes[];
  pvp_count?: Long;
  item_id?: Long;
  maps?: ChessBaseData[];
}

// oxfmt-ignore
export function encodeS2C_StageBuildAuto_Res(message: S2C_StageBuildAuto_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_StageBuildAuto_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_StageBuildAuto_Res(message: S2C_StageBuildAuto_Res, bb: ByteBuffer): void {
  // repeated ChessBaseData show_maps = 1;
  let array$show_maps = message["show_maps"];
  if (array$show_maps !== undefined) {
    for (let value of array$show_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated RewardData show_items = 2;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated MenuDataInfoRes menus = 3;
  let array$menus = message["menus"];
  if (array$menus !== undefined) {
    for (let value of array$menus) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeMenuDataInfoRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 pvp_count = 4;
  let $pvp_count = message["pvp_count"];
  if ($pvp_count !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $pvp_count);
  }

  // optional int64 item_id = 5;
  let $item_id = message["item_id"];
  if ($item_id !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $item_id);
  }

  // repeated ChessBaseData maps = 6;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 50);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_StageBuildAuto_Res(binary: Uint8Array): S2C_StageBuildAuto_Res {
  return _decodeS2C_StageBuildAuto_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_StageBuildAuto_Res(bb: ByteBuffer): S2C_StageBuildAuto_Res {
  let message: S2C_StageBuildAuto_Res = {} as S2C_StageBuildAuto_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ChessBaseData show_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_maps"] || (message["show_maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated RewardData show_items = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated MenuDataInfoRes menus = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["menus"] || (message["menus"] = []);
        values.push(_decodeMenuDataInfoRes(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 pvp_count = 4;
      case 4: {
        message["pvp_count"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 item_id = 5;
      case 5: {
        message["item_id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated ChessBaseData maps = 6;
      case 6: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_StageGem_Req {
  gitemid?: Long;
  dests?: string;
}

// oxfmt-ignore
export function encodeC2S_StageGem_Req(message: C2S_StageGem_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_StageGem_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_StageGem_Req(message: C2S_StageGem_Req, bb: ByteBuffer): void {
  // optional uint64 gitemid = 1;
  let $gitemid = message["gitemid"];
  if ($gitemid !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $gitemid);
  }

  // optional string dests = 2;
  let $dests = message["dests"];
  if ($dests !== undefined) {
    writeVarint32(bb, 18);
    writeString(bb, $dests);
  }
}

// oxfmt-ignore
export function decodeC2S_StageGem_Req(binary: Uint8Array): C2S_StageGem_Req {
  return _decodeC2S_StageGem_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_StageGem_Req(bb: ByteBuffer): C2S_StageGem_Req {
  let message: C2S_StageGem_Req = {} as C2S_StageGem_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 gitemid = 1;
      case 1: {
        message["gitemid"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional string dests = 2;
      case 2: {
        message["dests"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_StageGem_Res {
  show_maps?: ChessBaseData[];
  show_items?: RewardData[];
  menus?: MenuDataInfoRes[];
  pvp_count?: Long;
  item_id?: Long;
  maps?: ChessBaseData[];
}

// oxfmt-ignore
export function encodeS2C_StageGem_Res(message: S2C_StageGem_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_StageGem_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_StageGem_Res(message: S2C_StageGem_Res, bb: ByteBuffer): void {
  // repeated ChessBaseData show_maps = 1;
  let array$show_maps = message["show_maps"];
  if (array$show_maps !== undefined) {
    for (let value of array$show_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated RewardData show_items = 2;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated MenuDataInfoRes menus = 3;
  let array$menus = message["menus"];
  if (array$menus !== undefined) {
    for (let value of array$menus) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeMenuDataInfoRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 pvp_count = 4;
  let $pvp_count = message["pvp_count"];
  if ($pvp_count !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $pvp_count);
  }

  // optional int64 item_id = 5;
  let $item_id = message["item_id"];
  if ($item_id !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $item_id);
  }

  // repeated ChessBaseData maps = 6;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 50);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_StageGem_Res(binary: Uint8Array): S2C_StageGem_Res {
  return _decodeS2C_StageGem_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_StageGem_Res(bb: ByteBuffer): S2C_StageGem_Res {
  let message: S2C_StageGem_Res = {} as S2C_StageGem_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ChessBaseData show_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_maps"] || (message["show_maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated RewardData show_items = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated MenuDataInfoRes menus = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["menus"] || (message["menus"] = []);
        values.push(_decodeMenuDataInfoRes(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 pvp_count = 4;
      case 4: {
        message["pvp_count"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 item_id = 5;
      case 5: {
        message["item_id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated ChessBaseData maps = 6;
      case 6: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_StageClipper_Req {
  gitemid?: Long;
  dests?: string;
}

// oxfmt-ignore
export function encodeC2S_StageClipper_Req(message: C2S_StageClipper_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_StageClipper_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_StageClipper_Req(message: C2S_StageClipper_Req, bb: ByteBuffer): void {
  // optional uint64 gitemid = 1;
  let $gitemid = message["gitemid"];
  if ($gitemid !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $gitemid);
  }

  // optional string dests = 2;
  let $dests = message["dests"];
  if ($dests !== undefined) {
    writeVarint32(bb, 18);
    writeString(bb, $dests);
  }
}

// oxfmt-ignore
export function decodeC2S_StageClipper_Req(binary: Uint8Array): C2S_StageClipper_Req {
  return _decodeC2S_StageClipper_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_StageClipper_Req(bb: ByteBuffer): C2S_StageClipper_Req {
  let message: C2S_StageClipper_Req = {} as C2S_StageClipper_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 gitemid = 1;
      case 1: {
        message["gitemid"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional string dests = 2;
      case 2: {
        message["dests"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_StageClipper_Res {
  show_maps?: ChessBaseData[];
  show_items?: RewardData[];
  menus?: MenuDataInfoRes[];
  pvp_count?: Long;
  item_id?: Long;
  maps?: ChessBaseData[];
}

// oxfmt-ignore
export function encodeS2C_StageClipper_Res(message: S2C_StageClipper_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_StageClipper_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_StageClipper_Res(message: S2C_StageClipper_Res, bb: ByteBuffer): void {
  // repeated ChessBaseData show_maps = 1;
  let array$show_maps = message["show_maps"];
  if (array$show_maps !== undefined) {
    for (let value of array$show_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated RewardData show_items = 2;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated MenuDataInfoRes menus = 3;
  let array$menus = message["menus"];
  if (array$menus !== undefined) {
    for (let value of array$menus) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeMenuDataInfoRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 pvp_count = 4;
  let $pvp_count = message["pvp_count"];
  if ($pvp_count !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $pvp_count);
  }

  // optional int64 item_id = 5;
  let $item_id = message["item_id"];
  if ($item_id !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $item_id);
  }

  // repeated ChessBaseData maps = 6;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 50);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_StageClipper_Res(binary: Uint8Array): S2C_StageClipper_Res {
  return _decodeS2C_StageClipper_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_StageClipper_Res(bb: ByteBuffer): S2C_StageClipper_Res {
  let message: S2C_StageClipper_Res = {} as S2C_StageClipper_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ChessBaseData show_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_maps"] || (message["show_maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated RewardData show_items = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated MenuDataInfoRes menus = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["menus"] || (message["menus"] = []);
        values.push(_decodeMenuDataInfoRes(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 pvp_count = 4;
      case 4: {
        message["pvp_count"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 item_id = 5;
      case 5: {
        message["item_id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated ChessBaseData maps = 6;
      case 6: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_StageBaseBox_Req {
  id?: Long;
  gitemid?: Long;
}

// oxfmt-ignore
export function encodeC2S_StageBaseBox_Req(message: C2S_StageBaseBox_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_StageBaseBox_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_StageBaseBox_Req(message: C2S_StageBaseBox_Req, bb: ByteBuffer): void {
  // optional uint64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional uint64 gitemid = 2;
  let $gitemid = message["gitemid"];
  if ($gitemid !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $gitemid);
  }
}

// oxfmt-ignore
export function decodeC2S_StageBaseBox_Req(binary: Uint8Array): C2S_StageBaseBox_Req {
  return _decodeC2S_StageBaseBox_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_StageBaseBox_Req(bb: ByteBuffer): C2S_StageBaseBox_Req {
  let message: C2S_StageBaseBox_Req = {} as C2S_StageBaseBox_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 gitemid = 2;
      case 2: {
        message["gitemid"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_StageBaseBox_Res {
  show_maps?: ChessBaseData[];
  show_items?: RewardData[];
  menus?: MenuDataInfoRes[];
  pvp_count?: Long;
  item_id?: Long;
  maps?: ChessBaseData[];
}

// oxfmt-ignore
export function encodeS2C_StageBaseBox_Res(message: S2C_StageBaseBox_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_StageBaseBox_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_StageBaseBox_Res(message: S2C_StageBaseBox_Res, bb: ByteBuffer): void {
  // repeated ChessBaseData show_maps = 1;
  let array$show_maps = message["show_maps"];
  if (array$show_maps !== undefined) {
    for (let value of array$show_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated RewardData show_items = 2;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated MenuDataInfoRes menus = 3;
  let array$menus = message["menus"];
  if (array$menus !== undefined) {
    for (let value of array$menus) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeMenuDataInfoRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 pvp_count = 4;
  let $pvp_count = message["pvp_count"];
  if ($pvp_count !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $pvp_count);
  }

  // optional int64 item_id = 5;
  let $item_id = message["item_id"];
  if ($item_id !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $item_id);
  }

  // repeated ChessBaseData maps = 6;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 50);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_StageBaseBox_Res(binary: Uint8Array): S2C_StageBaseBox_Res {
  return _decodeS2C_StageBaseBox_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_StageBaseBox_Res(bb: ByteBuffer): S2C_StageBaseBox_Res {
  let message: S2C_StageBaseBox_Res = {} as S2C_StageBaseBox_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ChessBaseData show_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_maps"] || (message["show_maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated RewardData show_items = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated MenuDataInfoRes menus = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["menus"] || (message["menus"] = []);
        values.push(_decodeMenuDataInfoRes(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 pvp_count = 4;
      case 4: {
        message["pvp_count"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 item_id = 5;
      case 5: {
        message["item_id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated ChessBaseData maps = 6;
      case 6: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_StageBoxOpen_Req {
  id?: Long;
}

// oxfmt-ignore
export function encodeC2S_StageBoxOpen_Req(message: C2S_StageBoxOpen_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_StageBoxOpen_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_StageBoxOpen_Req(message: C2S_StageBoxOpen_Req, bb: ByteBuffer): void {
  // optional uint64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }
}

// oxfmt-ignore
export function decodeC2S_StageBoxOpen_Req(binary: Uint8Array): C2S_StageBoxOpen_Req {
  return _decodeC2S_StageBoxOpen_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_StageBoxOpen_Req(bb: ByteBuffer): C2S_StageBoxOpen_Req {
  let message: C2S_StageBoxOpen_Req = {} as C2S_StageBoxOpen_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_StageBoxOpen_Res {
  show_maps?: ChessBaseData[];
  show_items?: RewardData[];
  menus?: MenuDataInfoRes[];
  pvp_count?: Long;
  item_id?: Long;
  maps?: ChessBaseData[];
}

// oxfmt-ignore
export function encodeS2C_StageBoxOpen_Res(message: S2C_StageBoxOpen_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_StageBoxOpen_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_StageBoxOpen_Res(message: S2C_StageBoxOpen_Res, bb: ByteBuffer): void {
  // repeated ChessBaseData show_maps = 1;
  let array$show_maps = message["show_maps"];
  if (array$show_maps !== undefined) {
    for (let value of array$show_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated RewardData show_items = 2;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated MenuDataInfoRes menus = 3;
  let array$menus = message["menus"];
  if (array$menus !== undefined) {
    for (let value of array$menus) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeMenuDataInfoRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 pvp_count = 4;
  let $pvp_count = message["pvp_count"];
  if ($pvp_count !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $pvp_count);
  }

  // optional int64 item_id = 5;
  let $item_id = message["item_id"];
  if ($item_id !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $item_id);
  }

  // repeated ChessBaseData maps = 6;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 50);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_StageBoxOpen_Res(binary: Uint8Array): S2C_StageBoxOpen_Res {
  return _decodeS2C_StageBoxOpen_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_StageBoxOpen_Res(bb: ByteBuffer): S2C_StageBoxOpen_Res {
  let message: S2C_StageBoxOpen_Res = {} as S2C_StageBoxOpen_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ChessBaseData show_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_maps"] || (message["show_maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated RewardData show_items = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated MenuDataInfoRes menus = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["menus"] || (message["menus"] = []);
        values.push(_decodeMenuDataInfoRes(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 pvp_count = 4;
      case 4: {
        message["pvp_count"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 item_id = 5;
      case 5: {
        message["item_id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated ChessBaseData maps = 6;
      case 6: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_StageBuildCd_Req {
  id?: Long;
  source?: Long;
  cate?: Long;
}

// oxfmt-ignore
export function encodeC2S_StageBuildCd_Req(message: C2S_StageBuildCd_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_StageBuildCd_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_StageBuildCd_Req(message: C2S_StageBuildCd_Req, bb: ByteBuffer): void {
  // optional uint64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional uint64 source = 2;
  let $source = message["source"];
  if ($source !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $source);
  }

  // optional uint64 cate = 3;
  let $cate = message["cate"];
  if ($cate !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $cate);
  }
}

// oxfmt-ignore
export function decodeC2S_StageBuildCd_Req(binary: Uint8Array): C2S_StageBuildCd_Req {
  return _decodeC2S_StageBuildCd_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_StageBuildCd_Req(bb: ByteBuffer): C2S_StageBuildCd_Req {
  let message: C2S_StageBuildCd_Req = {} as C2S_StageBuildCd_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 source = 2;
      case 2: {
        message["source"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 cate = 3;
      case 3: {
        message["cate"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_StageBuildCd_Res {
  show_maps?: ChessBaseData[];
  show_items?: RewardData[];
  menus?: MenuDataInfoRes[];
  pvp_count?: Long;
  item_id?: Long;
  maps?: ChessBaseData[];
  guide?: Long;
}

// oxfmt-ignore
export function encodeS2C_StageBuildCd_Res(message: S2C_StageBuildCd_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_StageBuildCd_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_StageBuildCd_Res(message: S2C_StageBuildCd_Res, bb: ByteBuffer): void {
  // repeated ChessBaseData show_maps = 1;
  let array$show_maps = message["show_maps"];
  if (array$show_maps !== undefined) {
    for (let value of array$show_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated RewardData show_items = 2;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated MenuDataInfoRes menus = 3;
  let array$menus = message["menus"];
  if (array$menus !== undefined) {
    for (let value of array$menus) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeMenuDataInfoRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 pvp_count = 4;
  let $pvp_count = message["pvp_count"];
  if ($pvp_count !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $pvp_count);
  }

  // optional int64 item_id = 5;
  let $item_id = message["item_id"];
  if ($item_id !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $item_id);
  }

  // repeated ChessBaseData maps = 6;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 50);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 guide = 7;
  let $guide = message["guide"];
  if ($guide !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, $guide);
  }
}

// oxfmt-ignore
export function decodeS2C_StageBuildCd_Res(binary: Uint8Array): S2C_StageBuildCd_Res {
  return _decodeS2C_StageBuildCd_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_StageBuildCd_Res(bb: ByteBuffer): S2C_StageBuildCd_Res {
  let message: S2C_StageBuildCd_Res = {} as S2C_StageBuildCd_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ChessBaseData show_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_maps"] || (message["show_maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated RewardData show_items = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated MenuDataInfoRes menus = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["menus"] || (message["menus"] = []);
        values.push(_decodeMenuDataInfoRes(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 pvp_count = 4;
      case 4: {
        message["pvp_count"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 item_id = 5;
      case 5: {
        message["item_id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated ChessBaseData maps = 6;
      case 6: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 guide = 7;
      case 7: {
        message["guide"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_StageAcquire_Req {
  dest?: Long;
}

// oxfmt-ignore
export function encodeC2S_StageAcquire_Req(message: C2S_StageAcquire_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_StageAcquire_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_StageAcquire_Req(message: C2S_StageAcquire_Req, bb: ByteBuffer): void {
  // optional uint64 dest = 1;
  let $dest = message["dest"];
  if ($dest !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $dest);
  }
}

// oxfmt-ignore
export function decodeC2S_StageAcquire_Req(binary: Uint8Array): C2S_StageAcquire_Req {
  return _decodeC2S_StageAcquire_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_StageAcquire_Req(bb: ByteBuffer): C2S_StageAcquire_Req {
  let message: C2S_StageAcquire_Req = {} as C2S_StageAcquire_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 dest = 1;
      case 1: {
        message["dest"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_StageAcquire_Res {
  show_maps?: ChessBaseData[];
  maps?: ChessBaseData[];
  guide?: Long;
}

// oxfmt-ignore
export function encodeS2C_StageAcquire_Res(message: S2C_StageAcquire_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_StageAcquire_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_StageAcquire_Res(message: S2C_StageAcquire_Res, bb: ByteBuffer): void {
  // repeated ChessBaseData show_maps = 1;
  let array$show_maps = message["show_maps"];
  if (array$show_maps !== undefined) {
    for (let value of array$show_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated ChessBaseData maps = 2;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 guide = 3;
  let $guide = message["guide"];
  if ($guide !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $guide);
  }
}

// oxfmt-ignore
export function decodeS2C_StageAcquire_Res(binary: Uint8Array): S2C_StageAcquire_Res {
  return _decodeS2C_StageAcquire_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_StageAcquire_Res(bb: ByteBuffer): S2C_StageAcquire_Res {
  let message: S2C_StageAcquire_Res = {} as S2C_StageAcquire_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ChessBaseData show_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_maps"] || (message["show_maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated ChessBaseData maps = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 guide = 3;
      case 3: {
        message["guide"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_StageSell_Req {
  id?: Long;
  source?: Long;
}

// oxfmt-ignore
export function encodeC2S_StageSell_Req(message: C2S_StageSell_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_StageSell_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_StageSell_Req(message: C2S_StageSell_Req, bb: ByteBuffer): void {
  // optional uint64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional uint64 source = 2;
  let $source = message["source"];
  if ($source !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $source);
  }
}

// oxfmt-ignore
export function decodeC2S_StageSell_Req(binary: Uint8Array): C2S_StageSell_Req {
  return _decodeC2S_StageSell_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_StageSell_Req(bb: ByteBuffer): C2S_StageSell_Req {
  let message: C2S_StageSell_Req = {} as C2S_StageSell_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 source = 2;
      case 2: {
        message["source"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_StageSell_Res {
  show_maps?: ChessBaseData[];
  show_items?: RewardData[];
  menus?: MenuDataInfoRes[];
  pvp_count?: Long;
  item_id?: Long;
  maps?: ChessBaseData[];
}

// oxfmt-ignore
export function encodeS2C_StageSell_Res(message: S2C_StageSell_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_StageSell_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_StageSell_Res(message: S2C_StageSell_Res, bb: ByteBuffer): void {
  // repeated ChessBaseData show_maps = 1;
  let array$show_maps = message["show_maps"];
  if (array$show_maps !== undefined) {
    for (let value of array$show_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated RewardData show_items = 2;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated MenuDataInfoRes menus = 3;
  let array$menus = message["menus"];
  if (array$menus !== undefined) {
    for (let value of array$menus) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeMenuDataInfoRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 pvp_count = 4;
  let $pvp_count = message["pvp_count"];
  if ($pvp_count !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $pvp_count);
  }

  // optional int64 item_id = 5;
  let $item_id = message["item_id"];
  if ($item_id !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $item_id);
  }

  // repeated ChessBaseData maps = 6;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 50);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_StageSell_Res(binary: Uint8Array): S2C_StageSell_Res {
  return _decodeS2C_StageSell_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_StageSell_Res(bb: ByteBuffer): S2C_StageSell_Res {
  let message: S2C_StageSell_Res = {} as S2C_StageSell_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ChessBaseData show_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_maps"] || (message["show_maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated RewardData show_items = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated MenuDataInfoRes menus = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["menus"] || (message["menus"] = []);
        values.push(_decodeMenuDataInfoRes(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 pvp_count = 4;
      case 4: {
        message["pvp_count"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 item_id = 5;
      case 5: {
        message["item_id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated ChessBaseData maps = 6;
      case 6: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_RolePutIn_Req {
  source?: Long;
  item?: Long;
}

// oxfmt-ignore
export function encodeC2S_RolePutIn_Req(message: C2S_RolePutIn_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_RolePutIn_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_RolePutIn_Req(message: C2S_RolePutIn_Req, bb: ByteBuffer): void {
  // optional uint64 source = 1;
  let $source = message["source"];
  if ($source !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $source);
  }

  // optional uint64 item = 2;
  let $item = message["item"];
  if ($item !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $item);
  }
}

// oxfmt-ignore
export function decodeC2S_RolePutIn_Req(binary: Uint8Array): C2S_RolePutIn_Req {
  return _decodeC2S_RolePutIn_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_RolePutIn_Req(bb: ByteBuffer): C2S_RolePutIn_Req {
  let message: C2S_RolePutIn_Req = {} as C2S_RolePutIn_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 source = 1;
      case 1: {
        message["source"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 item = 2;
      case 2: {
        message["item"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_RolePutIn_Res {
  show_maps?: ChessBaseData[];
  maps?: ChessBaseData[];
  store_count?: number;
  store?: StoreBaseData[];
}

// oxfmt-ignore
export function encodeS2C_RolePutIn_Res(message: S2C_RolePutIn_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_RolePutIn_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_RolePutIn_Res(message: S2C_RolePutIn_Res, bb: ByteBuffer): void {
  // repeated ChessBaseData show_maps = 1;
  let array$show_maps = message["show_maps"];
  if (array$show_maps !== undefined) {
    for (let value of array$show_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated ChessBaseData maps = 2;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int32 store_count = 3;
  let $store_count = message["store_count"];
  if ($store_count !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, intToLong($store_count));
  }

  // repeated StoreBaseData store = 4;
  let array$store = message["store"];
  if (array$store !== undefined) {
    for (let value of array$store) {
      writeVarint32(bb, 34);
      let nested = popByteBuffer();
      _encodeStoreBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_RolePutIn_Res(binary: Uint8Array): S2C_RolePutIn_Res {
  return _decodeS2C_RolePutIn_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_RolePutIn_Res(bb: ByteBuffer): S2C_RolePutIn_Res {
  let message: S2C_RolePutIn_Res = {} as S2C_RolePutIn_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ChessBaseData show_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_maps"] || (message["show_maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated ChessBaseData maps = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int32 store_count = 3;
      case 3: {
        message["store_count"] = readVarint32(bb);
        break;
      }

      // repeated StoreBaseData store = 4;
      case 4: {
        let limit = pushTemporaryLength(bb);
        let values = message["store"] || (message["store"] = []);
        values.push(_decodeStoreBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_RolePullOut_Req {
  dest?: Long;
  item?: Long;
}

// oxfmt-ignore
export function encodeC2S_RolePullOut_Req(message: C2S_RolePullOut_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_RolePullOut_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_RolePullOut_Req(message: C2S_RolePullOut_Req, bb: ByteBuffer): void {
  // optional uint64 dest = 1;
  let $dest = message["dest"];
  if ($dest !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $dest);
  }

  // optional uint64 item = 2;
  let $item = message["item"];
  if ($item !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $item);
  }
}

// oxfmt-ignore
export function decodeC2S_RolePullOut_Req(binary: Uint8Array): C2S_RolePullOut_Req {
  return _decodeC2S_RolePullOut_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_RolePullOut_Req(bb: ByteBuffer): C2S_RolePullOut_Req {
  let message: C2S_RolePullOut_Req = {} as C2S_RolePullOut_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 dest = 1;
      case 1: {
        message["dest"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 item = 2;
      case 2: {
        message["item"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_RolePullOut_Res {
  show_maps?: ChessBaseData[];
  maps?: ChessBaseData[];
  guide?: Long;
}

// oxfmt-ignore
export function encodeS2C_RolePullOut_Res(message: S2C_RolePullOut_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_RolePullOut_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_RolePullOut_Res(message: S2C_RolePullOut_Res, bb: ByteBuffer): void {
  // repeated ChessBaseData show_maps = 1;
  let array$show_maps = message["show_maps"];
  if (array$show_maps !== undefined) {
    for (let value of array$show_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated ChessBaseData maps = 2;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 guide = 3;
  let $guide = message["guide"];
  if ($guide !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $guide);
  }
}

// oxfmt-ignore
export function decodeS2C_RolePullOut_Res(binary: Uint8Array): S2C_RolePullOut_Res {
  return _decodeS2C_RolePullOut_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_RolePullOut_Res(bb: ByteBuffer): S2C_RolePullOut_Res {
  let message: S2C_RolePullOut_Res = {} as S2C_RolePullOut_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ChessBaseData show_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_maps"] || (message["show_maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated ChessBaseData maps = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 guide = 3;
      case 3: {
        message["guide"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface TaskBaseData {
  task_id?: Long;
  count?: Long;
  status?: Long;
}

// oxfmt-ignore
export function encodeTaskBaseData(message: TaskBaseData): Uint8Array {
  let bb = popByteBuffer();
  _encodeTaskBaseData(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeTaskBaseData(message: TaskBaseData, bb: ByteBuffer): void {
  // optional int64 task_id = 1;
  let $task_id = message["task_id"];
  if ($task_id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $task_id);
  }

  // optional int64 count = 2;
  let $count = message["count"];
  if ($count !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $count);
  }

  // optional int64 status = 3;
  let $status = message["status"];
  if ($status !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $status);
  }
}

// oxfmt-ignore
export function decodeTaskBaseData(binary: Uint8Array): TaskBaseData {
  return _decodeTaskBaseData(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeTaskBaseData(bb: ByteBuffer): TaskBaseData {
  let message: TaskBaseData = {} as TaskBaseData;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 task_id = 1;
      case 1: {
        message["task_id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 count = 2;
      case 2: {
        message["count"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 status = 3;
      case 3: {
        message["status"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_TaskLineReward_Req {
  id?: Long;
  fps?: number;
}

// oxfmt-ignore
export function encodeC2S_TaskLineReward_Req(message: C2S_TaskLineReward_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_TaskLineReward_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_TaskLineReward_Req(message: C2S_TaskLineReward_Req, bb: ByteBuffer): void {
  // optional int64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional int32 fps = 2;
  let $fps = message["fps"];
  if ($fps !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($fps));
  }
}

// oxfmt-ignore
export function decodeC2S_TaskLineReward_Req(binary: Uint8Array): C2S_TaskLineReward_Req {
  return _decodeC2S_TaskLineReward_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_TaskLineReward_Req(bb: ByteBuffer): C2S_TaskLineReward_Req {
  let message: C2S_TaskLineReward_Req = {} as C2S_TaskLineReward_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int32 fps = 2;
      case 2: {
        message["fps"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_TaskLineReward_Res {
  show?: RewardData[];
  level?: Long;
  task?: TaskBaseData[];
  menus?: MenuDataInfoRes[];
  level_reward?: RewardData[];
  guide?: Long;
  new_reward?: RewardData[];
  mini_area_id?: number;
}

// oxfmt-ignore
export function encodeS2C_TaskLineReward_Res(message: S2C_TaskLineReward_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_TaskLineReward_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_TaskLineReward_Res(message: S2C_TaskLineReward_Res, bb: ByteBuffer): void {
  // repeated RewardData show = 1;
  let array$show = message["show"];
  if (array$show !== undefined) {
    for (let value of array$show) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 level = 2;
  let $level = message["level"];
  if ($level !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $level);
  }

  // repeated TaskBaseData task = 3;
  let array$task = message["task"];
  if (array$task !== undefined) {
    for (let value of array$task) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeTaskBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated MenuDataInfoRes menus = 4;
  let array$menus = message["menus"];
  if (array$menus !== undefined) {
    for (let value of array$menus) {
      writeVarint32(bb, 34);
      let nested = popByteBuffer();
      _encodeMenuDataInfoRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated RewardData level_reward = 5;
  let array$level_reward = message["level_reward"];
  if (array$level_reward !== undefined) {
    for (let value of array$level_reward) {
      writeVarint32(bb, 42);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 guide = 6;
  let $guide = message["guide"];
  if ($guide !== undefined) {
    writeVarint32(bb, 48);
    writeVarint64(bb, $guide);
  }

  // repeated RewardData new_reward = 7;
  let array$new_reward = message["new_reward"];
  if (array$new_reward !== undefined) {
    for (let value of array$new_reward) {
      writeVarint32(bb, 58);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int32 mini_area_id = 8;
  let $mini_area_id = message["mini_area_id"];
  if ($mini_area_id !== undefined) {
    writeVarint32(bb, 64);
    writeVarint64(bb, intToLong($mini_area_id));
  }
}

// oxfmt-ignore
export function decodeS2C_TaskLineReward_Res(binary: Uint8Array): S2C_TaskLineReward_Res {
  return _decodeS2C_TaskLineReward_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_TaskLineReward_Res(bb: ByteBuffer): S2C_TaskLineReward_Res {
  let message: S2C_TaskLineReward_Res = {} as S2C_TaskLineReward_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated RewardData show = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show"] || (message["show"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 level = 2;
      case 2: {
        message["level"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated TaskBaseData task = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["task"] || (message["task"] = []);
        values.push(_decodeTaskBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated MenuDataInfoRes menus = 4;
      case 4: {
        let limit = pushTemporaryLength(bb);
        let values = message["menus"] || (message["menus"] = []);
        values.push(_decodeMenuDataInfoRes(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated RewardData level_reward = 5;
      case 5: {
        let limit = pushTemporaryLength(bb);
        let values = message["level_reward"] || (message["level_reward"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 guide = 6;
      case 6: {
        message["guide"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated RewardData new_reward = 7;
      case 7: {
        let limit = pushTemporaryLength(bb);
        let values = message["new_reward"] || (message["new_reward"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int32 mini_area_id = 8;
      case 8: {
        message["mini_area_id"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_CostDiamond_Req {
  type?: Long;
  id?: Long;
  unique_id?: string;
  instance_id?: string;
  season_id?: number;
}

// oxfmt-ignore
export function encodeC2S_CostDiamond_Req(message: C2S_CostDiamond_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_CostDiamond_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_CostDiamond_Req(message: C2S_CostDiamond_Req, bb: ByteBuffer): void {
  // optional int64 type = 1;
  let $type = message["type"];
  if ($type !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $type);
  }

  // optional int64 id = 2;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $id);
  }

  // optional string unique_id = 3;
  let $unique_id = message["unique_id"];
  if ($unique_id !== undefined) {
    writeVarint32(bb, 26);
    writeString(bb, $unique_id);
  }

  // optional string instance_id = 4;
  let $instance_id = message["instance_id"];
  if ($instance_id !== undefined) {
    writeVarint32(bb, 34);
    writeString(bb, $instance_id);
  }

  // optional int32 season_id = 5;
  let $season_id = message["season_id"];
  if ($season_id !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, intToLong($season_id));
  }
}

// oxfmt-ignore
export function decodeC2S_CostDiamond_Req(binary: Uint8Array): C2S_CostDiamond_Req {
  return _decodeC2S_CostDiamond_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_CostDiamond_Req(bb: ByteBuffer): C2S_CostDiamond_Req {
  let message: C2S_CostDiamond_Req = {} as C2S_CostDiamond_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 type = 1;
      case 1: {
        message["type"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 id = 2;
      case 2: {
        message["id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional string unique_id = 3;
      case 3: {
        message["unique_id"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional string instance_id = 4;
      case 4: {
        message["instance_id"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional int32 season_id = 5;
      case 5: {
        message["season_id"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_CostDiamond_Res {
  show?: RewardData[];
  leftdiamondcount?: Long;
  gift?: GiftPackState[];
  bill_no?: string;
  gift_infinite?: GiftInfiniteState;
  unique_id?: string;
}

// oxfmt-ignore
export function encodeS2C_CostDiamond_Res(message: S2C_CostDiamond_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_CostDiamond_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_CostDiamond_Res(message: S2C_CostDiamond_Res, bb: ByteBuffer): void {
  // repeated RewardData show = 1;
  let array$show = message["show"];
  if (array$show !== undefined) {
    for (let value of array$show) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 leftdiamondcount = 2;
  let $leftdiamondcount = message["leftdiamondcount"];
  if ($leftdiamondcount !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $leftdiamondcount);
  }

  // repeated GiftPackState gift = 3;
  let array$gift = message["gift"];
  if (array$gift !== undefined) {
    for (let value of array$gift) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeGiftPackState(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional string bill_no = 4;
  let $bill_no = message["bill_no"];
  if ($bill_no !== undefined) {
    writeVarint32(bb, 34);
    writeString(bb, $bill_no);
  }

  // optional GiftInfiniteState gift_infinite = 5;
  let $gift_infinite = message["gift_infinite"];
  if ($gift_infinite !== undefined) {
    writeVarint32(bb, 42);
    let nested = popByteBuffer();
    _encodeGiftInfiniteState($gift_infinite, nested);
    writeVarint32(bb, nested["limit"]);
    writeByteBuffer(bb, nested);
    pushByteBuffer(nested);
  }

  // optional string unique_id = 7;
  let $unique_id = message["unique_id"];
  if ($unique_id !== undefined) {
    writeVarint32(bb, 58);
    writeString(bb, $unique_id);
  }
}

// oxfmt-ignore
export function decodeS2C_CostDiamond_Res(binary: Uint8Array): S2C_CostDiamond_Res {
  return _decodeS2C_CostDiamond_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_CostDiamond_Res(bb: ByteBuffer): S2C_CostDiamond_Res {
  let message: S2C_CostDiamond_Res = {} as S2C_CostDiamond_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated RewardData show = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show"] || (message["show"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 leftdiamondcount = 2;
      case 2: {
        message["leftdiamondcount"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated GiftPackState gift = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["gift"] || (message["gift"] = []);
        values.push(_decodeGiftPackState(bb));
        bb["limit"] = limit;
        break;
      }

      // optional string bill_no = 4;
      case 4: {
        message["bill_no"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional GiftInfiniteState gift_infinite = 5;
      case 5: {
        let limit = pushTemporaryLength(bb);
        message["gift_infinite"] = _decodeGiftInfiniteState(bb);
        bb["limit"] = limit;
        break;
      }

      // optional string unique_id = 7;
      case 7: {
        message["unique_id"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_GiftInfo_Req {
}

// oxfmt-ignore
export function encodeC2S_GiftInfo_Req(message: C2S_GiftInfo_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_GiftInfo_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_GiftInfo_Req(_message: C2S_GiftInfo_Req, _bb: ByteBuffer): void {}

// oxfmt-ignore
export function decodeC2S_GiftInfo_Req(binary: Uint8Array): C2S_GiftInfo_Req {
  return _decodeC2S_GiftInfo_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_GiftInfo_Req(bb: ByteBuffer): C2S_GiftInfo_Req {
  let message: C2S_GiftInfo_Req = {} as C2S_GiftInfo_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_GiftInfo_Res {
  gift?: GiftPackState[];
  pending_upgrade?: GiftPackState;
}

// oxfmt-ignore
export function encodeS2C_GiftInfo_Res(message: S2C_GiftInfo_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_GiftInfo_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_GiftInfo_Res(message: S2C_GiftInfo_Res, bb: ByteBuffer): void {
  // repeated GiftPackState gift = 1;
  let array$gift = message["gift"];
  if (array$gift !== undefined) {
    for (let value of array$gift) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeGiftPackState(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional GiftPackState pending_upgrade = 2;
  let $pending_upgrade = message["pending_upgrade"];
  if ($pending_upgrade !== undefined) {
    writeVarint32(bb, 18);
    let nested = popByteBuffer();
    _encodeGiftPackState($pending_upgrade, nested);
    writeVarint32(bb, nested["limit"]);
    writeByteBuffer(bb, nested);
    pushByteBuffer(nested);
  }
}

// oxfmt-ignore
export function decodeS2C_GiftInfo_Res(binary: Uint8Array): S2C_GiftInfo_Res {
  return _decodeS2C_GiftInfo_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_GiftInfo_Res(bb: ByteBuffer): S2C_GiftInfo_Res {
  let message: S2C_GiftInfo_Res = {} as S2C_GiftInfo_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated GiftPackState gift = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["gift"] || (message["gift"] = []);
        values.push(_decodeGiftPackState(bb));
        bb["limit"] = limit;
        break;
      }

      // optional GiftPackState pending_upgrade = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        message["pending_upgrade"] = _decodeGiftPackState(bb);
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_GiftTrigger_Req {
  scene?: GiftTriggerScene;
}

// oxfmt-ignore
export function encodeC2S_GiftTrigger_Req(message: C2S_GiftTrigger_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_GiftTrigger_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_GiftTrigger_Req(message: C2S_GiftTrigger_Req, bb: ByteBuffer): void {
  // optional GiftTriggerScene scene = 1;
  let $scene = message["scene"];
  if ($scene !== undefined) {
    writeVarint32(bb, 8);
    writeVarint32(bb, encodeGiftTriggerScene[$scene]);
  }
}

// oxfmt-ignore
export function decodeC2S_GiftTrigger_Req(binary: Uint8Array): C2S_GiftTrigger_Req {
  return _decodeC2S_GiftTrigger_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_GiftTrigger_Req(bb: ByteBuffer): C2S_GiftTrigger_Req {
  let message: C2S_GiftTrigger_Req = {} as C2S_GiftTrigger_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional GiftTriggerScene scene = 1;
      case 1: {
        message["scene"] = decodeGiftTriggerScene[readVarint32(bb)];
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_GiftTrigger_Res {
  gift?: GiftPackState[];
  popup_instance_id?: string;
}

// oxfmt-ignore
export function encodeS2C_GiftTrigger_Res(message: S2C_GiftTrigger_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_GiftTrigger_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_GiftTrigger_Res(message: S2C_GiftTrigger_Res, bb: ByteBuffer): void {
  // repeated GiftPackState gift = 1;
  let array$gift = message["gift"];
  if (array$gift !== undefined) {
    for (let value of array$gift) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeGiftPackState(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional string popup_instance_id = 2;
  let $popup_instance_id = message["popup_instance_id"];
  if ($popup_instance_id !== undefined) {
    writeVarint32(bb, 18);
    writeString(bb, $popup_instance_id);
  }
}

// oxfmt-ignore
export function decodeS2C_GiftTrigger_Res(binary: Uint8Array): S2C_GiftTrigger_Res {
  return _decodeS2C_GiftTrigger_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_GiftTrigger_Res(bb: ByteBuffer): S2C_GiftTrigger_Res {
  let message: S2C_GiftTrigger_Res = {} as S2C_GiftTrigger_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated GiftPackState gift = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["gift"] || (message["gift"] = []);
        values.push(_decodeGiftPackState(bb));
        bb["limit"] = limit;
        break;
      }

      // optional string popup_instance_id = 2;
      case 2: {
        message["popup_instance_id"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_GiftInfiniteInfo_Req {
}

// oxfmt-ignore
export function encodeC2S_GiftInfiniteInfo_Req(message: C2S_GiftInfiniteInfo_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_GiftInfiniteInfo_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_GiftInfiniteInfo_Req(_message: C2S_GiftInfiniteInfo_Req, _bb: ByteBuffer): void {}

// oxfmt-ignore
export function decodeC2S_GiftInfiniteInfo_Req(binary: Uint8Array): C2S_GiftInfiniteInfo_Req {
  return _decodeC2S_GiftInfiniteInfo_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_GiftInfiniteInfo_Req(bb: ByteBuffer): C2S_GiftInfiniteInfo_Req {
  let message: C2S_GiftInfiniteInfo_Req = {} as C2S_GiftInfiniteInfo_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_GiftInfiniteInfo_Res {
  state?: GiftInfiniteState;
}

// oxfmt-ignore
export function encodeS2C_GiftInfiniteInfo_Res(message: S2C_GiftInfiniteInfo_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_GiftInfiniteInfo_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_GiftInfiniteInfo_Res(message: S2C_GiftInfiniteInfo_Res, bb: ByteBuffer): void {
  // optional GiftInfiniteState state = 1;
  let $state = message["state"];
  if ($state !== undefined) {
    writeVarint32(bb, 10);
    let nested = popByteBuffer();
    _encodeGiftInfiniteState($state, nested);
    writeVarint32(bb, nested["limit"]);
    writeByteBuffer(bb, nested);
    pushByteBuffer(nested);
  }
}

// oxfmt-ignore
export function decodeS2C_GiftInfiniteInfo_Res(binary: Uint8Array): S2C_GiftInfiniteInfo_Res {
  return _decodeS2C_GiftInfiniteInfo_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_GiftInfiniteInfo_Res(bb: ByteBuffer): S2C_GiftInfiniteInfo_Res {
  let message: S2C_GiftInfiniteInfo_Res = {} as S2C_GiftInfiniteInfo_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional GiftInfiniteState state = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        message["state"] = _decodeGiftInfiniteState(bb);
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_GiftInfiniteClaim_Req {
  instance_id?: string;
  config_id?: Long;
  free_index?: Long;
}

// oxfmt-ignore
export function encodeC2S_GiftInfiniteClaim_Req(message: C2S_GiftInfiniteClaim_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_GiftInfiniteClaim_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_GiftInfiniteClaim_Req(message: C2S_GiftInfiniteClaim_Req, bb: ByteBuffer): void {
  // optional string instance_id = 1;
  let $instance_id = message["instance_id"];
  if ($instance_id !== undefined) {
    writeVarint32(bb, 10);
    writeString(bb, $instance_id);
  }

  // optional int64 config_id = 2;
  let $config_id = message["config_id"];
  if ($config_id !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $config_id);
  }

  // optional int64 free_index = 3;
  let $free_index = message["free_index"];
  if ($free_index !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $free_index);
  }
}

// oxfmt-ignore
export function decodeC2S_GiftInfiniteClaim_Req(binary: Uint8Array): C2S_GiftInfiniteClaim_Req {
  return _decodeC2S_GiftInfiniteClaim_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_GiftInfiniteClaim_Req(bb: ByteBuffer): C2S_GiftInfiniteClaim_Req {
  let message: C2S_GiftInfiniteClaim_Req = {} as C2S_GiftInfiniteClaim_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional string instance_id = 1;
      case 1: {
        message["instance_id"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional int64 config_id = 2;
      case 2: {
        message["config_id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 free_index = 3;
      case 3: {
        message["free_index"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_GiftInfiniteClaim_Res {
  show?: RewardData[];
  state?: GiftInfiniteState;
}

// oxfmt-ignore
export function encodeS2C_GiftInfiniteClaim_Res(message: S2C_GiftInfiniteClaim_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_GiftInfiniteClaim_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_GiftInfiniteClaim_Res(message: S2C_GiftInfiniteClaim_Res, bb: ByteBuffer): void {
  // repeated RewardData show = 1;
  let array$show = message["show"];
  if (array$show !== undefined) {
    for (let value of array$show) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional GiftInfiniteState state = 2;
  let $state = message["state"];
  if ($state !== undefined) {
    writeVarint32(bb, 18);
    let nested = popByteBuffer();
    _encodeGiftInfiniteState($state, nested);
    writeVarint32(bb, nested["limit"]);
    writeByteBuffer(bb, nested);
    pushByteBuffer(nested);
  }
}

// oxfmt-ignore
export function decodeS2C_GiftInfiniteClaim_Res(binary: Uint8Array): S2C_GiftInfiniteClaim_Res {
  return _decodeS2C_GiftInfiniteClaim_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_GiftInfiniteClaim_Res(bb: ByteBuffer): S2C_GiftInfiniteClaim_Res {
  let message: S2C_GiftInfiniteClaim_Res = {} as S2C_GiftInfiniteClaim_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated RewardData show = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show"] || (message["show"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional GiftInfiniteState state = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        message["state"] = _decodeGiftInfiniteState(bb);
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_LinkPush_Req {
  role_id?: Long;
  conn_id?: string;
  cmd?: string;
  code?: Long;
  text?: string;
  event?: string;
  data?: Uint8Array;
  time?: Long;
  secret?: string;
}

// oxfmt-ignore
export function encodeC2S_LinkPush_Req(message: C2S_LinkPush_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_LinkPush_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_LinkPush_Req(message: C2S_LinkPush_Req, bb: ByteBuffer): void {
  // optional uint64 role_id = 1;
  let $role_id = message["role_id"];
  if ($role_id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $role_id);
  }

  // optional string conn_id = 2;
  let $conn_id = message["conn_id"];
  if ($conn_id !== undefined) {
    writeVarint32(bb, 18);
    writeString(bb, $conn_id);
  }

  // optional string cmd = 3;
  let $cmd = message["cmd"];
  if ($cmd !== undefined) {
    writeVarint32(bb, 26);
    writeString(bb, $cmd);
  }

  // optional uint64 code = 4;
  let $code = message["code"];
  if ($code !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $code);
  }

  // optional string text = 5;
  let $text = message["text"];
  if ($text !== undefined) {
    writeVarint32(bb, 42);
    writeString(bb, $text);
  }

  // optional string event = 6;
  let $event = message["event"];
  if ($event !== undefined) {
    writeVarint32(bb, 50);
    writeString(bb, $event);
  }

  // optional bytes data = 7;
  let $data = message["data"];
  if ($data !== undefined) {
    writeVarint32(bb, 58);
    writeVarint32(bb, $data.length);

    writeBytes(bb, $data);
  }

  // optional int64 time = 8;
  let $time = message["time"];
  if ($time !== undefined) {
    writeVarint32(bb, 64);
    writeVarint64(bb, $time);
  }

  // optional string secret = 9;
  let $secret = message["secret"];
  if ($secret !== undefined) {
    writeVarint32(bb, 74);
    writeString(bb, $secret);
  }
}

// oxfmt-ignore
export function decodeC2S_LinkPush_Req(binary: Uint8Array): C2S_LinkPush_Req {
  return _decodeC2S_LinkPush_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_LinkPush_Req(bb: ByteBuffer): C2S_LinkPush_Req {
  let message: C2S_LinkPush_Req = {} as C2S_LinkPush_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 role_id = 1;
      case 1: {
        message["role_id"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional string conn_id = 2;
      case 2: {
        message["conn_id"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional string cmd = 3;
      case 3: {
        message["cmd"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional uint64 code = 4;
      case 4: {
        message["code"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional string text = 5;
      case 5: {
        message["text"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional string event = 6;
      case 6: {
        message["event"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional bytes data = 7;
      case 7: {
        message["data"] = readBytes(bb, readVarint32(bb));
        break;
      }

      // optional int64 time = 8;
      case 8: {
        message["time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional string secret = 9;
      case 9: {
        message["secret"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_LinkPush_Res {
  ok?: boolean;
  error?: string;
}

// oxfmt-ignore
export function encodeS2C_LinkPush_Res(message: S2C_LinkPush_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_LinkPush_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_LinkPush_Res(message: S2C_LinkPush_Res, bb: ByteBuffer): void {
  // optional bool ok = 1;
  let $ok = message["ok"];
  if ($ok !== undefined) {
    writeVarint32(bb, 8);
    writeByte(bb, $ok ? 1 : 0);
  }

  // optional string error = 2;
  let $error = message["error"];
  if ($error !== undefined) {
    writeVarint32(bb, 18);
    writeString(bb, $error);
  }
}

// oxfmt-ignore
export function decodeS2C_LinkPush_Res(binary: Uint8Array): S2C_LinkPush_Res {
  return _decodeS2C_LinkPush_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_LinkPush_Res(bb: ByteBuffer): S2C_LinkPush_Res {
  let message: S2C_LinkPush_Res = {} as S2C_LinkPush_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional bool ok = 1;
      case 1: {
        message["ok"] = !!readByte(bb);
        break;
      }

      // optional string error = 2;
      case 2: {
        message["error"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_StageOp_Res {
  result?: EServer;
  request_id?: string;
  code?: Long;
  message?: string;
  need_refresh?: boolean;
}

// oxfmt-ignore
export function encodeS2C_StageOp_Res(message: S2C_StageOp_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_StageOp_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_StageOp_Res(message: S2C_StageOp_Res, bb: ByteBuffer): void {
  // optional EServer result = 1;
  let $result = message["result"];
  if ($result !== undefined) {
    writeVarint32(bb, 8);
    writeVarint32(bb, encodeEServer[$result]);
  }

  // optional string request_id = 2;
  let $request_id = message["request_id"];
  if ($request_id !== undefined) {
    writeVarint32(bb, 18);
    writeString(bb, $request_id);
  }

  // optional uint64 code = 3;
  let $code = message["code"];
  if ($code !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $code);
  }

  // optional string message = 4;
  let $message = message["message"];
  if ($message !== undefined) {
    writeVarint32(bb, 34);
    writeString(bb, $message);
  }

  // optional bool need_refresh = 5;
  let $need_refresh = message["need_refresh"];
  if ($need_refresh !== undefined) {
    writeVarint32(bb, 40);
    writeByte(bb, $need_refresh ? 1 : 0);
  }
}

// oxfmt-ignore
export function decodeS2C_StageOp_Res(binary: Uint8Array): S2C_StageOp_Res {
  return _decodeS2C_StageOp_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_StageOp_Res(bb: ByteBuffer): S2C_StageOp_Res {
  let message: S2C_StageOp_Res = {} as S2C_StageOp_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional EServer result = 1;
      case 1: {
        message["result"] = decodeEServer[readVarint32(bb)];
        break;
      }

      // optional string request_id = 2;
      case 2: {
        message["request_id"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional uint64 code = 3;
      case 3: {
        message["code"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional string message = 4;
      case 4: {
        message["message"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional bool need_refresh = 5;
      case 5: {
        message["need_refresh"] = !!readByte(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_Pvp_Notify {
  RoleId?: Long;
  Point?: Long;
  State?: Long;
  Rank?: Long;
  EndTime?: Long;
  Round?: Long;
}

// oxfmt-ignore
export function encodeS2C_Pvp_Notify(message: S2C_Pvp_Notify): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_Pvp_Notify(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_Pvp_Notify(message: S2C_Pvp_Notify, bb: ByteBuffer): void {
  // optional uint64 RoleId = 1;
  let $RoleId = message["RoleId"];
  if ($RoleId !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $RoleId);
  }

  // optional uint64 Point = 2;
  let $Point = message["Point"];
  if ($Point !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $Point);
  }

  // optional uint64 State = 3;
  let $State = message["State"];
  if ($State !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $State);
  }

  // optional uint64 Rank = 4;
  let $Rank = message["Rank"];
  if ($Rank !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $Rank);
  }

  // optional uint64 EndTime = 5;
  let $EndTime = message["EndTime"];
  if ($EndTime !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $EndTime);
  }

  // optional uint64 Round = 6;
  let $Round = message["Round"];
  if ($Round !== undefined) {
    writeVarint32(bb, 48);
    writeVarint64(bb, $Round);
  }
}

// oxfmt-ignore
export function decodeS2C_Pvp_Notify(binary: Uint8Array): S2C_Pvp_Notify {
  return _decodeS2C_Pvp_Notify(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_Pvp_Notify(bb: ByteBuffer): S2C_Pvp_Notify {
  let message: S2C_Pvp_Notify = {} as S2C_Pvp_Notify;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 RoleId = 1;
      case 1: {
        message["RoleId"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 Point = 2;
      case 2: {
        message["Point"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 State = 3;
      case 3: {
        message["State"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 Rank = 4;
      case 4: {
        message["Rank"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 EndTime = 5;
      case 5: {
        message["EndTime"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 Round = 6;
      case 6: {
        message["Round"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_Activity_Notify {
  Data?: Long;
}

// oxfmt-ignore
export function encodeS2C_Activity_Notify(message: S2C_Activity_Notify): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_Activity_Notify(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_Activity_Notify(message: S2C_Activity_Notify, bb: ByteBuffer): void {
  // optional uint64 Data = 1;
  let $Data = message["Data"];
  if ($Data !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $Data);
  }
}

// oxfmt-ignore
export function decodeS2C_Activity_Notify(binary: Uint8Array): S2C_Activity_Notify {
  return _decodeS2C_Activity_Notify(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_Activity_Notify(bb: ByteBuffer): S2C_Activity_Notify {
  let message: S2C_Activity_Notify = {} as S2C_Activity_Notify;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 Data = 1;
      case 1: {
        message["Data"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_Disconnect_Notify {
  code?: Long;
  message?: string;
}

// oxfmt-ignore
export function encodeS2C_Disconnect_Notify(message: S2C_Disconnect_Notify): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_Disconnect_Notify(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_Disconnect_Notify(message: S2C_Disconnect_Notify, bb: ByteBuffer): void {
  // optional uint64 code = 1;
  let $code = message["code"];
  if ($code !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $code);
  }

  // optional string message = 2;
  let $message = message["message"];
  if ($message !== undefined) {
    writeVarint32(bb, 18);
    writeString(bb, $message);
  }
}

// oxfmt-ignore
export function decodeS2C_Disconnect_Notify(binary: Uint8Array): S2C_Disconnect_Notify {
  return _decodeS2C_Disconnect_Notify(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_Disconnect_Notify(bb: ByteBuffer): S2C_Disconnect_Notify {
  let message: S2C_Disconnect_Notify = {} as S2C_Disconnect_Notify;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 code = 1;
      case 1: {
        message["code"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional string message = 2;
      case 2: {
        message["message"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_StageBuildItemOpen_Req {
  source?: Long;
}

// oxfmt-ignore
export function encodeC2S_StageBuildItemOpen_Req(message: C2S_StageBuildItemOpen_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_StageBuildItemOpen_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_StageBuildItemOpen_Req(message: C2S_StageBuildItemOpen_Req, bb: ByteBuffer): void {
  // optional uint64 source = 1;
  let $source = message["source"];
  if ($source !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $source);
  }
}

// oxfmt-ignore
export function decodeC2S_StageBuildItemOpen_Req(binary: Uint8Array): C2S_StageBuildItemOpen_Req {
  return _decodeC2S_StageBuildItemOpen_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_StageBuildItemOpen_Req(bb: ByteBuffer): C2S_StageBuildItemOpen_Req {
  let message: C2S_StageBuildItemOpen_Req = {} as C2S_StageBuildItemOpen_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 source = 1;
      case 1: {
        message["source"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_StageBuildItemOpen_Res {
  show_maps?: ChessBaseData[];
  maps?: ChessBaseData[];
  guide?: Long;
}

// oxfmt-ignore
export function encodeS2C_StageBuildItemOpen_Res(message: S2C_StageBuildItemOpen_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_StageBuildItemOpen_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_StageBuildItemOpen_Res(message: S2C_StageBuildItemOpen_Res, bb: ByteBuffer): void {
  // repeated ChessBaseData show_maps = 1;
  let array$show_maps = message["show_maps"];
  if (array$show_maps !== undefined) {
    for (let value of array$show_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated ChessBaseData maps = 2;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 guide = 3;
  let $guide = message["guide"];
  if ($guide !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $guide);
  }
}

// oxfmt-ignore
export function decodeS2C_StageBuildItemOpen_Res(binary: Uint8Array): S2C_StageBuildItemOpen_Res {
  return _decodeS2C_StageBuildItemOpen_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_StageBuildItemOpen_Res(bb: ByteBuffer): S2C_StageBuildItemOpen_Res {
  let message: S2C_StageBuildItemOpen_Res = {} as S2C_StageBuildItemOpen_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ChessBaseData show_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_maps"] || (message["show_maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated ChessBaseData maps = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 guide = 3;
      case 3: {
        message["guide"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_StageBuy_Req {
  id?: Long;
  cate?: Long;
}

// oxfmt-ignore
export function encodeC2S_StageBuy_Req(message: C2S_StageBuy_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_StageBuy_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_StageBuy_Req(message: C2S_StageBuy_Req, bb: ByteBuffer): void {
  // optional uint64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional uint64 cate = 2;
  let $cate = message["cate"];
  if ($cate !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $cate);
  }
}

// oxfmt-ignore
export function decodeC2S_StageBuy_Req(binary: Uint8Array): C2S_StageBuy_Req {
  return _decodeC2S_StageBuy_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_StageBuy_Req(bb: ByteBuffer): C2S_StageBuy_Req {
  let message: C2S_StageBuy_Req = {} as C2S_StageBuy_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 cate = 2;
      case 2: {
        message["cate"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_StageBuy_Res {
  show_maps?: ChessBaseData[];
  show_items?: RewardData[];
  menus?: MenuDataInfoRes[];
  pvp_count?: Long;
  item_id?: Long;
  maps?: ChessBaseData[];
}

// oxfmt-ignore
export function encodeS2C_StageBuy_Res(message: S2C_StageBuy_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_StageBuy_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_StageBuy_Res(message: S2C_StageBuy_Res, bb: ByteBuffer): void {
  // repeated ChessBaseData show_maps = 1;
  let array$show_maps = message["show_maps"];
  if (array$show_maps !== undefined) {
    for (let value of array$show_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated RewardData show_items = 2;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated MenuDataInfoRes menus = 3;
  let array$menus = message["menus"];
  if (array$menus !== undefined) {
    for (let value of array$menus) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeMenuDataInfoRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 pvp_count = 4;
  let $pvp_count = message["pvp_count"];
  if ($pvp_count !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $pvp_count);
  }

  // optional int64 item_id = 5;
  let $item_id = message["item_id"];
  if ($item_id !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $item_id);
  }

  // repeated ChessBaseData maps = 6;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 50);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_StageBuy_Res(binary: Uint8Array): S2C_StageBuy_Res {
  return _decodeS2C_StageBuy_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_StageBuy_Res(bb: ByteBuffer): S2C_StageBuy_Res {
  let message: S2C_StageBuy_Res = {} as S2C_StageBuy_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ChessBaseData show_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_maps"] || (message["show_maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated RewardData show_items = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated MenuDataInfoRes menus = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["menus"] || (message["menus"] = []);
        values.push(_decodeMenuDataInfoRes(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 pvp_count = 4;
      case 4: {
        message["pvp_count"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 item_id = 5;
      case 5: {
        message["item_id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated ChessBaseData maps = 6;
      case 6: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_StageRecall_Req {
  dest?: Long;
}

// oxfmt-ignore
export function encodeC2S_StageRecall_Req(message: C2S_StageRecall_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_StageRecall_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_StageRecall_Req(message: C2S_StageRecall_Req, bb: ByteBuffer): void {
  // optional uint64 dest = 1;
  let $dest = message["dest"];
  if ($dest !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $dest);
  }
}

// oxfmt-ignore
export function decodeC2S_StageRecall_Req(binary: Uint8Array): C2S_StageRecall_Req {
  return _decodeC2S_StageRecall_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_StageRecall_Req(bb: ByteBuffer): C2S_StageRecall_Req {
  let message: C2S_StageRecall_Req = {} as C2S_StageRecall_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 dest = 1;
      case 1: {
        message["dest"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_StageRecall_Res {
  show_maps?: ChessBaseData[];
  show_items?: RewardData[];
  menus?: MenuDataInfoRes[];
  pvp_count?: Long;
  item_id?: Long;
  maps?: ChessBaseData[];
}

// oxfmt-ignore
export function encodeS2C_StageRecall_Res(message: S2C_StageRecall_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_StageRecall_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_StageRecall_Res(message: S2C_StageRecall_Res, bb: ByteBuffer): void {
  // repeated ChessBaseData show_maps = 1;
  let array$show_maps = message["show_maps"];
  if (array$show_maps !== undefined) {
    for (let value of array$show_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated RewardData show_items = 2;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated MenuDataInfoRes menus = 3;
  let array$menus = message["menus"];
  if (array$menus !== undefined) {
    for (let value of array$menus) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeMenuDataInfoRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 pvp_count = 4;
  let $pvp_count = message["pvp_count"];
  if ($pvp_count !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $pvp_count);
  }

  // optional int64 item_id = 5;
  let $item_id = message["item_id"];
  if ($item_id !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $item_id);
  }

  // repeated ChessBaseData maps = 6;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 50);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_StageRecall_Res(binary: Uint8Array): S2C_StageRecall_Res {
  return _decodeS2C_StageRecall_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_StageRecall_Res(bb: ByteBuffer): S2C_StageRecall_Res {
  let message: S2C_StageRecall_Res = {} as S2C_StageRecall_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ChessBaseData show_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_maps"] || (message["show_maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated RewardData show_items = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated MenuDataInfoRes menus = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["menus"] || (message["menus"] = []);
        values.push(_decodeMenuDataInfoRes(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 pvp_count = 4;
      case 4: {
        message["pvp_count"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 item_id = 5;
      case 5: {
        message["item_id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated ChessBaseData maps = 6;
      case 6: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_StageTear_Req {
  gitemlist?: string;
}

// oxfmt-ignore
export function encodeC2S_StageTear_Req(message: C2S_StageTear_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_StageTear_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_StageTear_Req(message: C2S_StageTear_Req, bb: ByteBuffer): void {
  // optional string gitemlist = 1;
  let $gitemlist = message["gitemlist"];
  if ($gitemlist !== undefined) {
    writeVarint32(bb, 10);
    writeString(bb, $gitemlist);
  }
}

// oxfmt-ignore
export function decodeC2S_StageTear_Req(binary: Uint8Array): C2S_StageTear_Req {
  return _decodeC2S_StageTear_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_StageTear_Req(bb: ByteBuffer): C2S_StageTear_Req {
  let message: C2S_StageTear_Req = {} as C2S_StageTear_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional string gitemlist = 1;
      case 1: {
        message["gitemlist"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_StageTear_Res {
  show_maps?: ChessBaseData[];
  show_items?: RewardData[];
  menus?: MenuDataInfoRes[];
  pvp_count?: Long;
  item_id?: Long;
  maps?: ChessBaseData[];
}

// oxfmt-ignore
export function encodeS2C_StageTear_Res(message: S2C_StageTear_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_StageTear_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_StageTear_Res(message: S2C_StageTear_Res, bb: ByteBuffer): void {
  // repeated ChessBaseData show_maps = 1;
  let array$show_maps = message["show_maps"];
  if (array$show_maps !== undefined) {
    for (let value of array$show_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated RewardData show_items = 2;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated MenuDataInfoRes menus = 3;
  let array$menus = message["menus"];
  if (array$menus !== undefined) {
    for (let value of array$menus) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeMenuDataInfoRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 pvp_count = 4;
  let $pvp_count = message["pvp_count"];
  if ($pvp_count !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $pvp_count);
  }

  // optional int64 item_id = 5;
  let $item_id = message["item_id"];
  if ($item_id !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $item_id);
  }

  // repeated ChessBaseData maps = 6;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 50);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_StageTear_Res(binary: Uint8Array): S2C_StageTear_Res {
  return _decodeS2C_StageTear_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_StageTear_Res(bb: ByteBuffer): S2C_StageTear_Res {
  let message: S2C_StageTear_Res = {} as S2C_StageTear_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ChessBaseData show_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_maps"] || (message["show_maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated RewardData show_items = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated MenuDataInfoRes menus = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["menus"] || (message["menus"] = []);
        values.push(_decodeMenuDataInfoRes(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 pvp_count = 4;
      case 4: {
        message["pvp_count"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 item_id = 5;
      case 5: {
        message["item_id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated ChessBaseData maps = 6;
      case 6: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_StageSand_Req {
  gitemid?: Long;
}

// oxfmt-ignore
export function encodeC2S_StageSand_Req(message: C2S_StageSand_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_StageSand_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_StageSand_Req(message: C2S_StageSand_Req, bb: ByteBuffer): void {
  // optional uint64 gitemid = 1;
  let $gitemid = message["gitemid"];
  if ($gitemid !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $gitemid);
  }
}

// oxfmt-ignore
export function decodeC2S_StageSand_Req(binary: Uint8Array): C2S_StageSand_Req {
  return _decodeC2S_StageSand_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_StageSand_Req(bb: ByteBuffer): C2S_StageSand_Req {
  let message: C2S_StageSand_Req = {} as C2S_StageSand_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 gitemid = 1;
      case 1: {
        message["gitemid"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_StageSand_Res {
  show_maps?: ChessBaseData[];
  show_items?: RewardData[];
  menus?: MenuDataInfoRes[];
  pvp_count?: Long;
  item_id?: Long;
  maps?: ChessBaseData[];
}

// oxfmt-ignore
export function encodeS2C_StageSand_Res(message: S2C_StageSand_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_StageSand_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_StageSand_Res(message: S2C_StageSand_Res, bb: ByteBuffer): void {
  // repeated ChessBaseData show_maps = 1;
  let array$show_maps = message["show_maps"];
  if (array$show_maps !== undefined) {
    for (let value of array$show_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated RewardData show_items = 2;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated MenuDataInfoRes menus = 3;
  let array$menus = message["menus"];
  if (array$menus !== undefined) {
    for (let value of array$menus) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeMenuDataInfoRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 pvp_count = 4;
  let $pvp_count = message["pvp_count"];
  if ($pvp_count !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $pvp_count);
  }

  // optional int64 item_id = 5;
  let $item_id = message["item_id"];
  if ($item_id !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $item_id);
  }

  // repeated ChessBaseData maps = 6;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 50);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_StageSand_Res(binary: Uint8Array): S2C_StageSand_Res {
  return _decodeS2C_StageSand_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_StageSand_Res(bb: ByteBuffer): S2C_StageSand_Res {
  let message: S2C_StageSand_Res = {} as S2C_StageSand_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ChessBaseData show_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_maps"] || (message["show_maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated RewardData show_items = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated MenuDataInfoRes menus = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["menus"] || (message["menus"] = []);
        values.push(_decodeMenuDataInfoRes(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 pvp_count = 4;
      case 4: {
        message["pvp_count"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 item_id = 5;
      case 5: {
        message["item_id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated ChessBaseData maps = 6;
      case 6: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_TaskMenuReward_Req {
  id?: Long;
  chess?: string;
  dests?: string;
  fps?: number;
}

// oxfmt-ignore
export function encodeC2S_TaskMenuReward_Req(message: C2S_TaskMenuReward_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_TaskMenuReward_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_TaskMenuReward_Req(message: C2S_TaskMenuReward_Req, bb: ByteBuffer): void {
  // optional int64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional string chess = 2;
  let $chess = message["chess"];
  if ($chess !== undefined) {
    writeVarint32(bb, 18);
    writeString(bb, $chess);
  }

  // optional string dests = 3;
  let $dests = message["dests"];
  if ($dests !== undefined) {
    writeVarint32(bb, 26);
    writeString(bb, $dests);
  }

  // optional int32 fps = 4;
  let $fps = message["fps"];
  if ($fps !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, intToLong($fps));
  }
}

// oxfmt-ignore
export function decodeC2S_TaskMenuReward_Req(binary: Uint8Array): C2S_TaskMenuReward_Req {
  return _decodeC2S_TaskMenuReward_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_TaskMenuReward_Req(bb: ByteBuffer): C2S_TaskMenuReward_Req {
  let message: C2S_TaskMenuReward_Req = {} as C2S_TaskMenuReward_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional string chess = 2;
      case 2: {
        message["chess"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional string dests = 3;
      case 3: {
        message["dests"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional int32 fps = 4;
      case 4: {
        message["fps"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_TaskMenuReward_Res {
  show?: RewardData[];
  maps?: ChessBaseData[];
  menus?: MenuDataInfoRes[];
  left_time?: Long;
  pvp_count?: Long;
  show_maps?: ChessBaseData[];
  show_bag?: RewardData[];
  guide?: Long;
  heat_fire_gitemids?: Long[];
}

// oxfmt-ignore
export function encodeS2C_TaskMenuReward_Res(message: S2C_TaskMenuReward_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_TaskMenuReward_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_TaskMenuReward_Res(message: S2C_TaskMenuReward_Res, bb: ByteBuffer): void {
  // repeated RewardData show = 1;
  let array$show = message["show"];
  if (array$show !== undefined) {
    for (let value of array$show) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated ChessBaseData maps = 2;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated MenuDataInfoRes menus = 3;
  let array$menus = message["menus"];
  if (array$menus !== undefined) {
    for (let value of array$menus) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeMenuDataInfoRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 left_time = 4;
  let $left_time = message["left_time"];
  if ($left_time !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $left_time);
  }

  // optional int64 pvp_count = 5;
  let $pvp_count = message["pvp_count"];
  if ($pvp_count !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $pvp_count);
  }

  // repeated ChessBaseData show_maps = 6;
  let array$show_maps = message["show_maps"];
  if (array$show_maps !== undefined) {
    for (let value of array$show_maps) {
      writeVarint32(bb, 50);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated RewardData show_bag = 7;
  let array$show_bag = message["show_bag"];
  if (array$show_bag !== undefined) {
    for (let value of array$show_bag) {
      writeVarint32(bb, 58);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 guide = 8;
  let $guide = message["guide"];
  if ($guide !== undefined) {
    writeVarint32(bb, 64);
    writeVarint64(bb, $guide);
  }

  // repeated uint64 heat_fire_gitemids = 9;
  let array$heat_fire_gitemids = message["heat_fire_gitemids"];
  if (array$heat_fire_gitemids !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$heat_fire_gitemids) {
      writeVarint64(packed, value);
    }
    writeVarint32(bb, 74);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }
}

// oxfmt-ignore
export function decodeS2C_TaskMenuReward_Res(binary: Uint8Array): S2C_TaskMenuReward_Res {
  return _decodeS2C_TaskMenuReward_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_TaskMenuReward_Res(bb: ByteBuffer): S2C_TaskMenuReward_Res {
  let message: S2C_TaskMenuReward_Res = {} as S2C_TaskMenuReward_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated RewardData show = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show"] || (message["show"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated ChessBaseData maps = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated MenuDataInfoRes menus = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["menus"] || (message["menus"] = []);
        values.push(_decodeMenuDataInfoRes(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 left_time = 4;
      case 4: {
        message["left_time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 pvp_count = 5;
      case 5: {
        message["pvp_count"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated ChessBaseData show_maps = 6;
      case 6: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_maps"] || (message["show_maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated RewardData show_bag = 7;
      case 7: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_bag"] || (message["show_bag"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 guide = 8;
      case 8: {
        message["guide"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated uint64 heat_fire_gitemids = 9;
      case 9: {
        let values = message["heat_fire_gitemids"] || (message["heat_fire_gitemids"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint64(bb, /* unsigned */ true));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint64(bb, /* unsigned */ true));
        }
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface ActivityGroupConfigShowRes {
  id?: Long;
  activity_id?: Long;
  season?: Long;
  name?: string;
  desc?: string;
  end_desc?: string;
}

// oxfmt-ignore
export function encodeActivityGroupConfigShowRes(message: ActivityGroupConfigShowRes): Uint8Array {
  let bb = popByteBuffer();
  _encodeActivityGroupConfigShowRes(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeActivityGroupConfigShowRes(message: ActivityGroupConfigShowRes, bb: ByteBuffer): void {
  // optional int64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional int64 activity_id = 2;
  let $activity_id = message["activity_id"];
  if ($activity_id !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $activity_id);
  }

  // optional int64 season = 3;
  let $season = message["season"];
  if ($season !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $season);
  }

  // optional string name = 4;
  let $name = message["name"];
  if ($name !== undefined) {
    writeVarint32(bb, 34);
    writeString(bb, $name);
  }

  // optional string desc = 5;
  let $desc = message["desc"];
  if ($desc !== undefined) {
    writeVarint32(bb, 42);
    writeString(bb, $desc);
  }

  // optional string end_desc = 6;
  let $end_desc = message["end_desc"];
  if ($end_desc !== undefined) {
    writeVarint32(bb, 50);
    writeString(bb, $end_desc);
  }
}

// oxfmt-ignore
export function decodeActivityGroupConfigShowRes(binary: Uint8Array): ActivityGroupConfigShowRes {
  return _decodeActivityGroupConfigShowRes(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeActivityGroupConfigShowRes(bb: ByteBuffer): ActivityGroupConfigShowRes {
  let message: ActivityGroupConfigShowRes = {} as ActivityGroupConfigShowRes;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 activity_id = 2;
      case 2: {
        message["activity_id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 season = 3;
      case 3: {
        message["season"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional string name = 4;
      case 4: {
        message["name"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional string desc = 5;
      case 5: {
        message["desc"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional string end_desc = 6;
      case 6: {
        message["end_desc"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface CardGroupSeasonConfigShowRes {
  id?: Long;
  index?: Long;
  season?: Long;
  name?: string;
  res?: string;
  document?: string;
  res2?: string;
}

// oxfmt-ignore
export function encodeCardGroupSeasonConfigShowRes(message: CardGroupSeasonConfigShowRes): Uint8Array {
  let bb = popByteBuffer();
  _encodeCardGroupSeasonConfigShowRes(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeCardGroupSeasonConfigShowRes(message: CardGroupSeasonConfigShowRes, bb: ByteBuffer): void {
  // optional int64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional int64 index = 2;
  let $index = message["index"];
  if ($index !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $index);
  }

  // optional int64 season = 3;
  let $season = message["season"];
  if ($season !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $season);
  }

  // optional string name = 4;
  let $name = message["name"];
  if ($name !== undefined) {
    writeVarint32(bb, 34);
    writeString(bb, $name);
  }

  // optional string res = 5;
  let $res = message["res"];
  if ($res !== undefined) {
    writeVarint32(bb, 42);
    writeString(bb, $res);
  }

  // optional string document = 6;
  let $document = message["document"];
  if ($document !== undefined) {
    writeVarint32(bb, 50);
    writeString(bb, $document);
  }

  // optional string res2 = 7;
  let $res2 = message["res2"];
  if ($res2 !== undefined) {
    writeVarint32(bb, 58);
    writeString(bb, $res2);
  }
}

// oxfmt-ignore
export function decodeCardGroupSeasonConfigShowRes(binary: Uint8Array): CardGroupSeasonConfigShowRes {
  return _decodeCardGroupSeasonConfigShowRes(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeCardGroupSeasonConfigShowRes(bb: ByteBuffer): CardGroupSeasonConfigShowRes {
  let message: CardGroupSeasonConfigShowRes = {} as CardGroupSeasonConfigShowRes;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 index = 2;
      case 2: {
        message["index"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 season = 3;
      case 3: {
        message["season"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional string name = 4;
      case 4: {
        message["name"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional string res = 5;
      case 5: {
        message["res"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional string document = 6;
      case 6: {
        message["document"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional string res2 = 7;
      case 7: {
        message["res2"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface CardSeasonConfigShowRes {
  id?: Long;
  index?: Long;
  season?: Long;
  name?: string;
  res?: string;
  document?: string;
}

// oxfmt-ignore
export function encodeCardSeasonConfigShowRes(message: CardSeasonConfigShowRes): Uint8Array {
  let bb = popByteBuffer();
  _encodeCardSeasonConfigShowRes(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeCardSeasonConfigShowRes(message: CardSeasonConfigShowRes, bb: ByteBuffer): void {
  // optional int64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional int64 index = 2;
  let $index = message["index"];
  if ($index !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $index);
  }

  // optional int64 season = 3;
  let $season = message["season"];
  if ($season !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $season);
  }

  // optional string name = 4;
  let $name = message["name"];
  if ($name !== undefined) {
    writeVarint32(bb, 34);
    writeString(bb, $name);
  }

  // optional string res = 5;
  let $res = message["res"];
  if ($res !== undefined) {
    writeVarint32(bb, 42);
    writeString(bb, $res);
  }

  // optional string document = 6;
  let $document = message["document"];
  if ($document !== undefined) {
    writeVarint32(bb, 50);
    writeString(bb, $document);
  }
}

// oxfmt-ignore
export function decodeCardSeasonConfigShowRes(binary: Uint8Array): CardSeasonConfigShowRes {
  return _decodeCardSeasonConfigShowRes(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeCardSeasonConfigShowRes(bb: ByteBuffer): CardSeasonConfigShowRes {
  let message: CardSeasonConfigShowRes = {} as CardSeasonConfigShowRes;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 index = 2;
      case 2: {
        message["index"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 season = 3;
      case 3: {
        message["season"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional string name = 4;
      case 4: {
        message["name"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional string res = 5;
      case 5: {
        message["res"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional string document = 6;
      case 6: {
        message["document"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface CardResourceConfigShowRes {
  activity_group?: ActivityGroupConfigShowRes[];
  card_group_season?: CardGroupSeasonConfigShowRes[];
  card_season?: CardSeasonConfigShowRes[];
  group?: string;
}

// oxfmt-ignore
export function encodeCardResourceConfigShowRes(message: CardResourceConfigShowRes): Uint8Array {
  let bb = popByteBuffer();
  _encodeCardResourceConfigShowRes(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeCardResourceConfigShowRes(message: CardResourceConfigShowRes, bb: ByteBuffer): void {
  // repeated ActivityGroupConfigShowRes activity_group = 1;
  let array$activity_group = message["activity_group"];
  if (array$activity_group !== undefined) {
    for (let value of array$activity_group) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeActivityGroupConfigShowRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated CardGroupSeasonConfigShowRes card_group_season = 2;
  let array$card_group_season = message["card_group_season"];
  if (array$card_group_season !== undefined) {
    for (let value of array$card_group_season) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeCardGroupSeasonConfigShowRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated CardSeasonConfigShowRes card_season = 3;
  let array$card_season = message["card_season"];
  if (array$card_season !== undefined) {
    for (let value of array$card_season) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeCardSeasonConfigShowRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional string group = 4;
  let $group = message["group"];
  if ($group !== undefined) {
    writeVarint32(bb, 34);
    writeString(bb, $group);
  }
}

// oxfmt-ignore
export function decodeCardResourceConfigShowRes(binary: Uint8Array): CardResourceConfigShowRes {
  return _decodeCardResourceConfigShowRes(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeCardResourceConfigShowRes(bb: ByteBuffer): CardResourceConfigShowRes {
  let message: CardResourceConfigShowRes = {} as CardResourceConfigShowRes;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ActivityGroupConfigShowRes activity_group = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["activity_group"] || (message["activity_group"] = []);
        values.push(_decodeActivityGroupConfigShowRes(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated CardGroupSeasonConfigShowRes card_group_season = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["card_group_season"] || (message["card_group_season"] = []);
        values.push(_decodeCardGroupSeasonConfigShowRes(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated CardSeasonConfigShowRes card_season = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["card_season"] || (message["card_season"] = []);
        values.push(_decodeCardSeasonConfigShowRes(bb));
        bb["limit"] = limit;
        break;
      }

      // optional string group = 4;
      case 4: {
        message["group"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_CardResource_Req {
  group?: string;
}

// oxfmt-ignore
export function encodeC2S_CardResource_Req(message: C2S_CardResource_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_CardResource_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_CardResource_Req(message: C2S_CardResource_Req, bb: ByteBuffer): void {
  // optional string group = 1;
  let $group = message["group"];
  if ($group !== undefined) {
    writeVarint32(bb, 10);
    writeString(bb, $group);
  }
}

// oxfmt-ignore
export function decodeC2S_CardResource_Req(binary: Uint8Array): C2S_CardResource_Req {
  return _decodeC2S_CardResource_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_CardResource_Req(bb: ByteBuffer): C2S_CardResource_Req {
  let message: C2S_CardResource_Req = {} as C2S_CardResource_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional string group = 1;
      case 1: {
        message["group"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_CardResource_Res {
  config?: CardResourceConfigShowRes;
  role_config?: CardResourceConfigShowRes;
}

// oxfmt-ignore
export function encodeS2C_CardResource_Res(message: S2C_CardResource_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_CardResource_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_CardResource_Res(message: S2C_CardResource_Res, bb: ByteBuffer): void {
  // optional CardResourceConfigShowRes config = 1;
  let $config = message["config"];
  if ($config !== undefined) {
    writeVarint32(bb, 10);
    let nested = popByteBuffer();
    _encodeCardResourceConfigShowRes($config, nested);
    writeVarint32(bb, nested["limit"]);
    writeByteBuffer(bb, nested);
    pushByteBuffer(nested);
  }

  // optional CardResourceConfigShowRes role_config = 2;
  let $role_config = message["role_config"];
  if ($role_config !== undefined) {
    writeVarint32(bb, 18);
    let nested = popByteBuffer();
    _encodeCardResourceConfigShowRes($role_config, nested);
    writeVarint32(bb, nested["limit"]);
    writeByteBuffer(bb, nested);
    pushByteBuffer(nested);
  }
}

// oxfmt-ignore
export function decodeS2C_CardResource_Res(binary: Uint8Array): S2C_CardResource_Res {
  return _decodeS2C_CardResource_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_CardResource_Res(bb: ByteBuffer): S2C_CardResource_Res {
  let message: S2C_CardResource_Res = {} as S2C_CardResource_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional CardResourceConfigShowRes config = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        message["config"] = _decodeCardResourceConfigShowRes(bb);
        bb["limit"] = limit;
        break;
      }

      // optional CardResourceConfigShowRes role_config = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        message["role_config"] = _decodeCardResourceConfigShowRes(bb);
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface ActivityTimeBaseData {
  id?: Long;
  season?: Long;
  group?: Long;
  start_time?: Long;
  end_time?: Long;
}

// oxfmt-ignore
export function encodeActivityTimeBaseData(message: ActivityTimeBaseData): Uint8Array {
  let bb = popByteBuffer();
  _encodeActivityTimeBaseData(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeActivityTimeBaseData(message: ActivityTimeBaseData, bb: ByteBuffer): void {
  // optional int64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional int64 season = 2;
  let $season = message["season"];
  if ($season !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $season);
  }

  // optional int64 group = 3;
  let $group = message["group"];
  if ($group !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $group);
  }

  // optional int64 start_time = 4;
  let $start_time = message["start_time"];
  if ($start_time !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $start_time);
  }

  // optional int64 end_time = 5;
  let $end_time = message["end_time"];
  if ($end_time !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $end_time);
  }
}

// oxfmt-ignore
export function decodeActivityTimeBaseData(binary: Uint8Array): ActivityTimeBaseData {
  return _decodeActivityTimeBaseData(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeActivityTimeBaseData(bb: ByteBuffer): ActivityTimeBaseData {
  let message: ActivityTimeBaseData = {} as ActivityTimeBaseData;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 season = 2;
      case 2: {
        message["season"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 group = 3;
      case 3: {
        message["group"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 start_time = 4;
      case 4: {
        message["start_time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 end_time = 5;
      case 5: {
        message["end_time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface ActivityRewardShowRes {
  type?: Long;
  items?: ChessBaseData[];
  values?: Long[];
  show?: ChessBaseData[];
}

// oxfmt-ignore
export function encodeActivityRewardShowRes(message: ActivityRewardShowRes): Uint8Array {
  let bb = popByteBuffer();
  _encodeActivityRewardShowRes(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeActivityRewardShowRes(message: ActivityRewardShowRes, bb: ByteBuffer): void {
  // optional int64 type = 1;
  let $type = message["type"];
  if ($type !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $type);
  }

  // repeated ChessBaseData items = 2;
  let array$items = message["items"];
  if (array$items !== undefined) {
    for (let value of array$items) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated int64 values = 3;
  let array$values = message["values"];
  if (array$values !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$values) {
      writeVarint64(packed, value);
    }
    writeVarint32(bb, 26);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // repeated ChessBaseData show = 4;
  let array$show = message["show"];
  if (array$show !== undefined) {
    for (let value of array$show) {
      writeVarint32(bb, 34);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeActivityRewardShowRes(binary: Uint8Array): ActivityRewardShowRes {
  return _decodeActivityRewardShowRes(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeActivityRewardShowRes(bb: ByteBuffer): ActivityRewardShowRes {
  let message: ActivityRewardShowRes = {} as ActivityRewardShowRes;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 type = 1;
      case 1: {
        message["type"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated ChessBaseData items = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["items"] || (message["items"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated int64 values = 3;
      case 3: {
        let values = message["values"] || (message["values"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint64(bb, /* unsigned */ false));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint64(bb, /* unsigned */ false));
        }
        break;
      }

      // repeated ChessBaseData show = 4;
      case 4: {
        let limit = pushTemporaryLength(bb);
        let values = message["show"] || (message["show"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface ActivityRoleInfoShowRes {
  id?: Long;
  season?: Long;
  season_begin?: Long;
  season_end?: Long;
  end_tag?: Long;
  reward_info?: ActivityRewardShowRes[];
}

// oxfmt-ignore
export function encodeActivityRoleInfoShowRes(message: ActivityRoleInfoShowRes): Uint8Array {
  let bb = popByteBuffer();
  _encodeActivityRoleInfoShowRes(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeActivityRoleInfoShowRes(message: ActivityRoleInfoShowRes, bb: ByteBuffer): void {
  // optional int64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional int64 season = 2;
  let $season = message["season"];
  if ($season !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $season);
  }

  // optional int64 season_begin = 3;
  let $season_begin = message["season_begin"];
  if ($season_begin !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $season_begin);
  }

  // optional int64 season_end = 4;
  let $season_end = message["season_end"];
  if ($season_end !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $season_end);
  }

  // optional int64 end_tag = 5;
  let $end_tag = message["end_tag"];
  if ($end_tag !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $end_tag);
  }

  // repeated ActivityRewardShowRes reward_info = 6;
  let array$reward_info = message["reward_info"];
  if (array$reward_info !== undefined) {
    for (let value of array$reward_info) {
      writeVarint32(bb, 50);
      let nested = popByteBuffer();
      _encodeActivityRewardShowRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeActivityRoleInfoShowRes(binary: Uint8Array): ActivityRoleInfoShowRes {
  return _decodeActivityRoleInfoShowRes(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeActivityRoleInfoShowRes(bb: ByteBuffer): ActivityRoleInfoShowRes {
  let message: ActivityRoleInfoShowRes = {} as ActivityRoleInfoShowRes;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 season = 2;
      case 2: {
        message["season"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 season_begin = 3;
      case 3: {
        message["season_begin"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 season_end = 4;
      case 4: {
        message["season_end"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 end_tag = 5;
      case 5: {
        message["end_tag"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated ActivityRewardShowRes reward_info = 6;
      case 6: {
        let limit = pushTemporaryLength(bb);
        let values = message["reward_info"] || (message["reward_info"] = []);
        values.push(_decodeActivityRewardShowRes(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_ActivityGet_Req {
}

// oxfmt-ignore
export function encodeC2S_ActivityGet_Req(message: C2S_ActivityGet_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_ActivityGet_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_ActivityGet_Req(_message: C2S_ActivityGet_Req, _bb: ByteBuffer): void {}

// oxfmt-ignore
export function decodeC2S_ActivityGet_Req(binary: Uint8Array): C2S_ActivityGet_Req {
  return _decodeC2S_ActivityGet_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_ActivityGet_Req(bb: ByteBuffer): C2S_ActivityGet_Req {
  let message: C2S_ActivityGet_Req = {} as C2S_ActivityGet_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_ActivityGet_Res {
  show?: ActivityTimeBaseData[];
  activity_info?: ActivityRoleInfoShowRes[];
}

// oxfmt-ignore
export function encodeS2C_ActivityGet_Res(message: S2C_ActivityGet_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_ActivityGet_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_ActivityGet_Res(message: S2C_ActivityGet_Res, bb: ByteBuffer): void {
  // repeated ActivityTimeBaseData show = 1;
  let array$show = message["show"];
  if (array$show !== undefined) {
    for (let value of array$show) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeActivityTimeBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated ActivityRoleInfoShowRes activity_info = 2;
  let array$activity_info = message["activity_info"];
  if (array$activity_info !== undefined) {
    for (let value of array$activity_info) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeActivityRoleInfoShowRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_ActivityGet_Res(binary: Uint8Array): S2C_ActivityGet_Res {
  return _decodeS2C_ActivityGet_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_ActivityGet_Res(bb: ByteBuffer): S2C_ActivityGet_Res {
  let message: S2C_ActivityGet_Res = {} as S2C_ActivityGet_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ActivityTimeBaseData show = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show"] || (message["show"] = []);
        values.push(_decodeActivityTimeBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated ActivityRoleInfoShowRes activity_info = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["activity_info"] || (message["activity_info"] = []);
        values.push(_decodeActivityRoleInfoShowRes(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_StageMap_Req {
  map?: string;
}

// oxfmt-ignore
export function encodeC2S_StageMap_Req(message: C2S_StageMap_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_StageMap_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_StageMap_Req(message: C2S_StageMap_Req, bb: ByteBuffer): void {
  // optional string map = 1;
  let $map = message["map"];
  if ($map !== undefined) {
    writeVarint32(bb, 10);
    writeString(bb, $map);
  }
}

// oxfmt-ignore
export function decodeC2S_StageMap_Req(binary: Uint8Array): C2S_StageMap_Req {
  return _decodeC2S_StageMap_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_StageMap_Req(bb: ByteBuffer): C2S_StageMap_Req {
  let message: C2S_StageMap_Req = {} as C2S_StageMap_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional string map = 1;
      case 1: {
        message["map"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_StageMap_Res {
  map?: string;
}

// oxfmt-ignore
export function encodeS2C_StageMap_Res(message: S2C_StageMap_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_StageMap_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_StageMap_Res(message: S2C_StageMap_Res, bb: ByteBuffer): void {
  // optional string map = 1;
  let $map = message["map"];
  if ($map !== undefined) {
    writeVarint32(bb, 10);
    writeString(bb, $map);
  }
}

// oxfmt-ignore
export function decodeS2C_StageMap_Res(binary: Uint8Array): S2C_StageMap_Res {
  return _decodeS2C_StageMap_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_StageMap_Res(bb: ByteBuffer): S2C_StageMap_Res {
  let message: S2C_StageMap_Res = {} as S2C_StageMap_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional string map = 1;
      case 1: {
        message["map"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_StageEnter_Req {
}

// oxfmt-ignore
export function encodeC2S_StageEnter_Req(message: C2S_StageEnter_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_StageEnter_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_StageEnter_Req(_message: C2S_StageEnter_Req, _bb: ByteBuffer): void {}

// oxfmt-ignore
export function decodeC2S_StageEnter_Req(binary: Uint8Array): C2S_StageEnter_Req {
  return _decodeC2S_StageEnter_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_StageEnter_Req(bb: ByteBuffer): C2S_StageEnter_Req {
  let message: C2S_StageEnter_Req = {} as C2S_StageEnter_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_StageEnter_Res {
  maps?: ChessBaseData[];
  grids?: string;
}

// oxfmt-ignore
export function encodeS2C_StageEnter_Res(message: S2C_StageEnter_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_StageEnter_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_StageEnter_Res(message: S2C_StageEnter_Res, bb: ByteBuffer): void {
  // repeated ChessBaseData maps = 1;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional string grids = 2;
  let $grids = message["grids"];
  if ($grids !== undefined) {
    writeVarint32(bb, 18);
    writeString(bb, $grids);
  }
}

// oxfmt-ignore
export function decodeS2C_StageEnter_Res(binary: Uint8Array): S2C_StageEnter_Res {
  return _decodeS2C_StageEnter_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_StageEnter_Res(bb: ByteBuffer): S2C_StageEnter_Res {
  let message: S2C_StageEnter_Res = {} as S2C_StageEnter_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ChessBaseData maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional string grids = 2;
      case 2: {
        message["grids"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface FogBoardGridData {
  id?: number;
  gitemid?: Long;
  num?: number;
  guid?: number;
  end_time?: Long;
  state?: number;
  board_id?: number;
  mask?: number;
  shade?: number;
}

// oxfmt-ignore
export function encodeFogBoardGridData(message: FogBoardGridData): Uint8Array {
  let bb = popByteBuffer();
  _encodeFogBoardGridData(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeFogBoardGridData(message: FogBoardGridData, bb: ByteBuffer): void {
  // optional int32 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($id));
  }

  // optional int64 gitemid = 2;
  let $gitemid = message["gitemid"];
  if ($gitemid !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $gitemid);
  }

  // optional int32 num = 3;
  let $num = message["num"];
  if ($num !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, intToLong($num));
  }

  // optional uint32 guid = 4;
  let $guid = message["guid"];
  if ($guid !== undefined) {
    writeVarint32(bb, 32);
    writeVarint32(bb, $guid);
  }

  // optional int64 end_time = 5;
  let $end_time = message["end_time"];
  if ($end_time !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $end_time);
  }

  // optional int32 state = 6;
  let $state = message["state"];
  if ($state !== undefined) {
    writeVarint32(bb, 48);
    writeVarint64(bb, intToLong($state));
  }

  // optional int32 board_id = 7;
  let $board_id = message["board_id"];
  if ($board_id !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, intToLong($board_id));
  }

  // optional int32 mask = 8;
  let $mask = message["mask"];
  if ($mask !== undefined) {
    writeVarint32(bb, 64);
    writeVarint64(bb, intToLong($mask));
  }

  // optional int32 shade = 9;
  let $shade = message["shade"];
  if ($shade !== undefined) {
    writeVarint32(bb, 72);
    writeVarint64(bb, intToLong($shade));
  }
}

// oxfmt-ignore
export function decodeFogBoardGridData(binary: Uint8Array): FogBoardGridData {
  return _decodeFogBoardGridData(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeFogBoardGridData(bb: ByteBuffer): FogBoardGridData {
  let message: FogBoardGridData = {} as FogBoardGridData;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 id = 1;
      case 1: {
        message["id"] = readVarint32(bb);
        break;
      }

      // optional int64 gitemid = 2;
      case 2: {
        message["gitemid"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int32 num = 3;
      case 3: {
        message["num"] = readVarint32(bb);
        break;
      }

      // optional uint32 guid = 4;
      case 4: {
        message["guid"] = readVarint32(bb) >>> 0;
        break;
      }

      // optional int64 end_time = 5;
      case 5: {
        message["end_time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int32 state = 6;
      case 6: {
        message["state"] = readVarint32(bb);
        break;
      }

      // optional int32 board_id = 7;
      case 7: {
        message["board_id"] = readVarint32(bb);
        break;
      }

      // optional int32 mask = 8;
      case 8: {
        message["mask"] = readVarint32(bb);
        break;
      }

      // optional int32 shade = 9;
      case 9: {
        message["shade"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface FogHandbookItemData {
  id?: number;
  series?: number;
  new?: number;
}

// oxfmt-ignore
export function encodeFogHandbookItemData(message: FogHandbookItemData): Uint8Array {
  let bb = popByteBuffer();
  _encodeFogHandbookItemData(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeFogHandbookItemData(message: FogHandbookItemData, bb: ByteBuffer): void {
  // optional int32 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($id));
  }

  // optional int32 series = 2;
  let $series = message["series"];
  if ($series !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($series));
  }

  // optional int32 new = 3;
  let $new = message["new"];
  if ($new !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, intToLong($new));
  }
}

// oxfmt-ignore
export function decodeFogHandbookItemData(binary: Uint8Array): FogHandbookItemData {
  return _decodeFogHandbookItemData(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeFogHandbookItemData(bb: ByteBuffer): FogHandbookItemData {
  let message: FogHandbookItemData = {} as FogHandbookItemData;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 id = 1;
      case 1: {
        message["id"] = readVarint32(bb);
        break;
      }

      // optional int32 series = 2;
      case 2: {
        message["series"] = readVarint32(bb);
        break;
      }

      // optional int32 new = 3;
      case 3: {
        message["new"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface FogHandbookInfoRes {
  items?: FogHandbookItemData[];
  reward?: number[];
}

// oxfmt-ignore
export function encodeFogHandbookInfoRes(message: FogHandbookInfoRes): Uint8Array {
  let bb = popByteBuffer();
  _encodeFogHandbookInfoRes(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeFogHandbookInfoRes(message: FogHandbookInfoRes, bb: ByteBuffer): void {
  // repeated FogHandbookItemData items = 1;
  let array$items = message["items"];
  if (array$items !== undefined) {
    for (let value of array$items) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeFogHandbookItemData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated int32 reward = 2;
  let array$reward = message["reward"];
  if (array$reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 18);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }
}

// oxfmt-ignore
export function decodeFogHandbookInfoRes(binary: Uint8Array): FogHandbookInfoRes {
  return _decodeFogHandbookInfoRes(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeFogHandbookInfoRes(bb: ByteBuffer): FogHandbookInfoRes {
  let message: FogHandbookInfoRes = {} as FogHandbookInfoRes;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated FogHandbookItemData items = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["items"] || (message["items"] = []);
        values.push(_decodeFogHandbookItemData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated int32 reward = 2;
      case 2: {
        let values = message["reward"] || (message["reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_FogBoardInfo_Req {
}

// oxfmt-ignore
export function encodeC2S_FogBoardInfo_Req(message: C2S_FogBoardInfo_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_FogBoardInfo_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_FogBoardInfo_Req(_message: C2S_FogBoardInfo_Req, _bb: ByteBuffer): void {}

// oxfmt-ignore
export function decodeC2S_FogBoardInfo_Req(binary: Uint8Array): C2S_FogBoardInfo_Req {
  return _decodeC2S_FogBoardInfo_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_FogBoardInfo_Req(bb: ByteBuffer): C2S_FogBoardInfo_Req {
  let message: C2S_FogBoardInfo_Req = {} as C2S_FogBoardInfo_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface FogAutoMergeRule {
  level?: number;
  item_ids?: number[];
}

// oxfmt-ignore
export function encodeFogAutoMergeRule(message: FogAutoMergeRule): Uint8Array {
  let bb = popByteBuffer();
  _encodeFogAutoMergeRule(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeFogAutoMergeRule(message: FogAutoMergeRule, bb: ByteBuffer): void {
  // optional int32 level = 1;
  let $level = message["level"];
  if ($level !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($level));
  }

  // repeated int32 item_ids = 2;
  let array$item_ids = message["item_ids"];
  if (array$item_ids !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$item_ids) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 18);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }
}

// oxfmt-ignore
export function decodeFogAutoMergeRule(binary: Uint8Array): FogAutoMergeRule {
  return _decodeFogAutoMergeRule(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeFogAutoMergeRule(bb: ByteBuffer): FogAutoMergeRule {
  let message: FogAutoMergeRule = {} as FogAutoMergeRule;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 level = 1;
      case 1: {
        message["level"] = readVarint32(bb);
        break;
      }

      // repeated int32 item_ids = 2;
      case 2: {
        let values = message["item_ids"] || (message["item_ids"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_FogBoardInfo_Res {
  season?: number;
  end_time?: Long;
  fog_maps?: FogBoardGridData[];
  fog_bag_count?: number;
  fog_bag_id?: number;
  fog_bag_array?: number[];
  point?: number;
  reward?: number[];
  task_point?: number;
  task_reward?: number[];
  board_index?: string;
  entered?: number;
  auto_merge_level?: number;
  upgrade_need?: number;
  auto_merge_open?: number;
  auto_merge_rules?: FogAutoMergeRule[];
}

// oxfmt-ignore
export function encodeS2C_FogBoardInfo_Res(message: S2C_FogBoardInfo_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_FogBoardInfo_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_FogBoardInfo_Res(message: S2C_FogBoardInfo_Res, bb: ByteBuffer): void {
  // optional int32 season = 1;
  let $season = message["season"];
  if ($season !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($season));
  }

  // optional int64 end_time = 2;
  let $end_time = message["end_time"];
  if ($end_time !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $end_time);
  }

  // repeated FogBoardGridData fog_maps = 3;
  let array$fog_maps = message["fog_maps"];
  if (array$fog_maps !== undefined) {
    for (let value of array$fog_maps) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeFogBoardGridData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int32 fog_bag_count = 4;
  let $fog_bag_count = message["fog_bag_count"];
  if ($fog_bag_count !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, intToLong($fog_bag_count));
  }

  // optional int32 fog_bag_id = 5;
  let $fog_bag_id = message["fog_bag_id"];
  if ($fog_bag_id !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, intToLong($fog_bag_id));
  }

  // repeated int32 fog_bag_array = 6;
  let array$fog_bag_array = message["fog_bag_array"];
  if (array$fog_bag_array !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$fog_bag_array) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 50);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int32 point = 7;
  let $point = message["point"];
  if ($point !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, intToLong($point));
  }

  // repeated int32 reward = 8;
  let array$reward = message["reward"];
  if (array$reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 66);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int32 task_point = 9;
  let $task_point = message["task_point"];
  if ($task_point !== undefined) {
    writeVarint32(bb, 72);
    writeVarint64(bb, intToLong($task_point));
  }

  // repeated int32 task_reward = 10;
  let array$task_reward = message["task_reward"];
  if (array$task_reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$task_reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 82);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional string board_index = 11;
  let $board_index = message["board_index"];
  if ($board_index !== undefined) {
    writeVarint32(bb, 90);
    writeString(bb, $board_index);
  }

  // optional int32 entered = 12;
  let $entered = message["entered"];
  if ($entered !== undefined) {
    writeVarint32(bb, 96);
    writeVarint64(bb, intToLong($entered));
  }

  // optional int32 auto_merge_level = 13;
  let $auto_merge_level = message["auto_merge_level"];
  if ($auto_merge_level !== undefined) {
    writeVarint32(bb, 104);
    writeVarint64(bb, intToLong($auto_merge_level));
  }

  // optional int32 upgrade_need = 14;
  let $upgrade_need = message["upgrade_need"];
  if ($upgrade_need !== undefined) {
    writeVarint32(bb, 112);
    writeVarint64(bb, intToLong($upgrade_need));
  }

  // optional int32 auto_merge_open = 15;
  let $auto_merge_open = message["auto_merge_open"];
  if ($auto_merge_open !== undefined) {
    writeVarint32(bb, 120);
    writeVarint64(bb, intToLong($auto_merge_open));
  }

  // repeated FogAutoMergeRule auto_merge_rules = 16;
  let array$auto_merge_rules = message["auto_merge_rules"];
  if (array$auto_merge_rules !== undefined) {
    for (let value of array$auto_merge_rules) {
      writeVarint32(bb, 130);
      let nested = popByteBuffer();
      _encodeFogAutoMergeRule(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_FogBoardInfo_Res(binary: Uint8Array): S2C_FogBoardInfo_Res {
  return _decodeS2C_FogBoardInfo_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_FogBoardInfo_Res(bb: ByteBuffer): S2C_FogBoardInfo_Res {
  let message: S2C_FogBoardInfo_Res = {} as S2C_FogBoardInfo_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 season = 1;
      case 1: {
        message["season"] = readVarint32(bb);
        break;
      }

      // optional int64 end_time = 2;
      case 2: {
        message["end_time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated FogBoardGridData fog_maps = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["fog_maps"] || (message["fog_maps"] = []);
        values.push(_decodeFogBoardGridData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int32 fog_bag_count = 4;
      case 4: {
        message["fog_bag_count"] = readVarint32(bb);
        break;
      }

      // optional int32 fog_bag_id = 5;
      case 5: {
        message["fog_bag_id"] = readVarint32(bb);
        break;
      }

      // repeated int32 fog_bag_array = 6;
      case 6: {
        let values = message["fog_bag_array"] || (message["fog_bag_array"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional int32 point = 7;
      case 7: {
        message["point"] = readVarint32(bb);
        break;
      }

      // repeated int32 reward = 8;
      case 8: {
        let values = message["reward"] || (message["reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional int32 task_point = 9;
      case 9: {
        message["task_point"] = readVarint32(bb);
        break;
      }

      // repeated int32 task_reward = 10;
      case 10: {
        let values = message["task_reward"] || (message["task_reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional string board_index = 11;
      case 11: {
        message["board_index"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional int32 entered = 12;
      case 12: {
        message["entered"] = readVarint32(bb);
        break;
      }

      // optional int32 auto_merge_level = 13;
      case 13: {
        message["auto_merge_level"] = readVarint32(bb);
        break;
      }

      // optional int32 upgrade_need = 14;
      case 14: {
        message["upgrade_need"] = readVarint32(bb);
        break;
      }

      // optional int32 auto_merge_open = 15;
      case 15: {
        message["auto_merge_open"] = readVarint32(bb);
        break;
      }

      // repeated FogAutoMergeRule auto_merge_rules = 16;
      case 16: {
        let limit = pushTemporaryLength(bb);
        let values = message["auto_merge_rules"] || (message["auto_merge_rules"] = []);
        values.push(_decodeFogAutoMergeRule(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_FogBoardAutoMergeOpen_Notify {
  level?: number;
  task_point?: number;
  upgrade_need?: number;
}

// oxfmt-ignore
export function encodeS2C_FogBoardAutoMergeOpen_Notify(message: S2C_FogBoardAutoMergeOpen_Notify): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_FogBoardAutoMergeOpen_Notify(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_FogBoardAutoMergeOpen_Notify(message: S2C_FogBoardAutoMergeOpen_Notify, bb: ByteBuffer): void {
  // optional int32 level = 1;
  let $level = message["level"];
  if ($level !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($level));
  }

  // optional int32 task_point = 2;
  let $task_point = message["task_point"];
  if ($task_point !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($task_point));
  }

  // optional int32 upgrade_need = 3;
  let $upgrade_need = message["upgrade_need"];
  if ($upgrade_need !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, intToLong($upgrade_need));
  }
}

// oxfmt-ignore
export function decodeS2C_FogBoardAutoMergeOpen_Notify(binary: Uint8Array): S2C_FogBoardAutoMergeOpen_Notify {
  return _decodeS2C_FogBoardAutoMergeOpen_Notify(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_FogBoardAutoMergeOpen_Notify(bb: ByteBuffer): S2C_FogBoardAutoMergeOpen_Notify {
  let message: S2C_FogBoardAutoMergeOpen_Notify = {} as S2C_FogBoardAutoMergeOpen_Notify;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 level = 1;
      case 1: {
        message["level"] = readVarint32(bb);
        break;
      }

      // optional int32 task_point = 2;
      case 2: {
        message["task_point"] = readVarint32(bb);
        break;
      }

      // optional int32 upgrade_need = 3;
      case 3: {
        message["upgrade_need"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_FogBoardAutoMergeUpdate_Notify {
  level?: number;
  upgrade_need?: number;
  is_upgrade?: number;
}

// oxfmt-ignore
export function encodeS2C_FogBoardAutoMergeUpdate_Notify(message: S2C_FogBoardAutoMergeUpdate_Notify): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_FogBoardAutoMergeUpdate_Notify(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_FogBoardAutoMergeUpdate_Notify(message: S2C_FogBoardAutoMergeUpdate_Notify, bb: ByteBuffer): void {
  // optional int32 level = 1;
  let $level = message["level"];
  if ($level !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($level));
  }

  // optional int32 upgrade_need = 2;
  let $upgrade_need = message["upgrade_need"];
  if ($upgrade_need !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($upgrade_need));
  }

  // optional int32 is_upgrade = 3;
  let $is_upgrade = message["is_upgrade"];
  if ($is_upgrade !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, intToLong($is_upgrade));
  }
}

// oxfmt-ignore
export function decodeS2C_FogBoardAutoMergeUpdate_Notify(binary: Uint8Array): S2C_FogBoardAutoMergeUpdate_Notify {
  return _decodeS2C_FogBoardAutoMergeUpdate_Notify(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_FogBoardAutoMergeUpdate_Notify(bb: ByteBuffer): S2C_FogBoardAutoMergeUpdate_Notify {
  let message: S2C_FogBoardAutoMergeUpdate_Notify = {} as S2C_FogBoardAutoMergeUpdate_Notify;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 level = 1;
      case 1: {
        message["level"] = readVarint32(bb);
        break;
      }

      // optional int32 upgrade_need = 2;
      case 2: {
        message["upgrade_need"] = readVarint32(bb);
        break;
      }

      // optional int32 is_upgrade = 3;
      case 3: {
        message["is_upgrade"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_FogBoardTaskInfo_Req {
}

// oxfmt-ignore
export function encodeC2S_FogBoardTaskInfo_Req(message: C2S_FogBoardTaskInfo_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_FogBoardTaskInfo_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_FogBoardTaskInfo_Req(_message: C2S_FogBoardTaskInfo_Req, _bb: ByteBuffer): void {}

// oxfmt-ignore
export function decodeC2S_FogBoardTaskInfo_Req(binary: Uint8Array): C2S_FogBoardTaskInfo_Req {
  return _decodeC2S_FogBoardTaskInfo_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_FogBoardTaskInfo_Req(bb: ByteBuffer): C2S_FogBoardTaskInfo_Req {
  let message: C2S_FogBoardTaskInfo_Req = {} as C2S_FogBoardTaskInfo_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_FogBoardTaskInfo_Res {
  task_vip?: number;
  task_point?: number;
  task_reward?: number[];
  task_vip_reward?: number[];
  auto_merge_open?: number;
}

// oxfmt-ignore
export function encodeS2C_FogBoardTaskInfo_Res(message: S2C_FogBoardTaskInfo_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_FogBoardTaskInfo_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_FogBoardTaskInfo_Res(message: S2C_FogBoardTaskInfo_Res, bb: ByteBuffer): void {
  // optional int32 task_vip = 1;
  let $task_vip = message["task_vip"];
  if ($task_vip !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($task_vip));
  }

  // optional int32 task_point = 2;
  let $task_point = message["task_point"];
  if ($task_point !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($task_point));
  }

  // repeated int32 task_reward = 3;
  let array$task_reward = message["task_reward"];
  if (array$task_reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$task_reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 26);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // repeated int32 task_vip_reward = 4;
  let array$task_vip_reward = message["task_vip_reward"];
  if (array$task_vip_reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$task_vip_reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 34);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int32 auto_merge_open = 5;
  let $auto_merge_open = message["auto_merge_open"];
  if ($auto_merge_open !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, intToLong($auto_merge_open));
  }
}

// oxfmt-ignore
export function decodeS2C_FogBoardTaskInfo_Res(binary: Uint8Array): S2C_FogBoardTaskInfo_Res {
  return _decodeS2C_FogBoardTaskInfo_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_FogBoardTaskInfo_Res(bb: ByteBuffer): S2C_FogBoardTaskInfo_Res {
  let message: S2C_FogBoardTaskInfo_Res = {} as S2C_FogBoardTaskInfo_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 task_vip = 1;
      case 1: {
        message["task_vip"] = readVarint32(bb);
        break;
      }

      // optional int32 task_point = 2;
      case 2: {
        message["task_point"] = readVarint32(bb);
        break;
      }

      // repeated int32 task_reward = 3;
      case 3: {
        let values = message["task_reward"] || (message["task_reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // repeated int32 task_vip_reward = 4;
      case 4: {
        let values = message["task_vip_reward"] || (message["task_vip_reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional int32 auto_merge_open = 5;
      case 5: {
        message["auto_merge_open"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_FogHandbookInfo_Req {
}

// oxfmt-ignore
export function encodeC2S_FogHandbookInfo_Req(message: C2S_FogHandbookInfo_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_FogHandbookInfo_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_FogHandbookInfo_Req(_message: C2S_FogHandbookInfo_Req, _bb: ByteBuffer): void {}

// oxfmt-ignore
export function decodeC2S_FogHandbookInfo_Req(binary: Uint8Array): C2S_FogHandbookInfo_Req {
  return _decodeC2S_FogHandbookInfo_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_FogHandbookInfo_Req(bb: ByteBuffer): C2S_FogHandbookInfo_Req {
  let message: C2S_FogHandbookInfo_Req = {} as C2S_FogHandbookInfo_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_FogHandbookInfo_Res {
  items?: FogHandbookItemData[];
  reward?: number[];
}

// oxfmt-ignore
export function encodeS2C_FogHandbookInfo_Res(message: S2C_FogHandbookInfo_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_FogHandbookInfo_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_FogHandbookInfo_Res(message: S2C_FogHandbookInfo_Res, bb: ByteBuffer): void {
  // repeated FogHandbookItemData items = 1;
  let array$items = message["items"];
  if (array$items !== undefined) {
    for (let value of array$items) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeFogHandbookItemData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated int32 reward = 2;
  let array$reward = message["reward"];
  if (array$reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 18);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }
}

// oxfmt-ignore
export function decodeS2C_FogHandbookInfo_Res(binary: Uint8Array): S2C_FogHandbookInfo_Res {
  return _decodeS2C_FogHandbookInfo_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_FogHandbookInfo_Res(bb: ByteBuffer): S2C_FogHandbookInfo_Res {
  let message: S2C_FogHandbookInfo_Res = {} as S2C_FogHandbookInfo_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated FogHandbookItemData items = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["items"] || (message["items"] = []);
        values.push(_decodeFogHandbookItemData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated int32 reward = 2;
      case 2: {
        let values = message["reward"] || (message["reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_FogBoardShadeCheck_Req {
}

// oxfmt-ignore
export function encodeC2S_FogBoardShadeCheck_Req(message: C2S_FogBoardShadeCheck_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_FogBoardShadeCheck_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_FogBoardShadeCheck_Req(_message: C2S_FogBoardShadeCheck_Req, _bb: ByteBuffer): void {}

// oxfmt-ignore
export function decodeC2S_FogBoardShadeCheck_Req(binary: Uint8Array): C2S_FogBoardShadeCheck_Req {
  return _decodeC2S_FogBoardShadeCheck_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_FogBoardShadeCheck_Req(bb: ByteBuffer): C2S_FogBoardShadeCheck_Req {
  let message: C2S_FogBoardShadeCheck_Req = {} as C2S_FogBoardShadeCheck_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_FogBoardShadeCheck_Res {
  season?: number;
  end_time?: Long;
  fog_maps?: FogBoardGridData[];
  fog_bag_count?: number;
  fog_bag_id?: number;
  fog_bag_array?: number[];
  point?: number;
  reward?: number[];
  task_point?: number;
  task_reward?: number[];
  board_index?: string;
}

// oxfmt-ignore
export function encodeS2C_FogBoardShadeCheck_Res(message: S2C_FogBoardShadeCheck_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_FogBoardShadeCheck_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_FogBoardShadeCheck_Res(message: S2C_FogBoardShadeCheck_Res, bb: ByteBuffer): void {
  // optional int32 season = 1;
  let $season = message["season"];
  if ($season !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($season));
  }

  // optional int64 end_time = 2;
  let $end_time = message["end_time"];
  if ($end_time !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $end_time);
  }

  // repeated FogBoardGridData fog_maps = 3;
  let array$fog_maps = message["fog_maps"];
  if (array$fog_maps !== undefined) {
    for (let value of array$fog_maps) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeFogBoardGridData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int32 fog_bag_count = 4;
  let $fog_bag_count = message["fog_bag_count"];
  if ($fog_bag_count !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, intToLong($fog_bag_count));
  }

  // optional int32 fog_bag_id = 5;
  let $fog_bag_id = message["fog_bag_id"];
  if ($fog_bag_id !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, intToLong($fog_bag_id));
  }

  // repeated int32 fog_bag_array = 6;
  let array$fog_bag_array = message["fog_bag_array"];
  if (array$fog_bag_array !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$fog_bag_array) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 50);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int32 point = 7;
  let $point = message["point"];
  if ($point !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, intToLong($point));
  }

  // repeated int32 reward = 8;
  let array$reward = message["reward"];
  if (array$reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 66);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int32 task_point = 9;
  let $task_point = message["task_point"];
  if ($task_point !== undefined) {
    writeVarint32(bb, 72);
    writeVarint64(bb, intToLong($task_point));
  }

  // repeated int32 task_reward = 10;
  let array$task_reward = message["task_reward"];
  if (array$task_reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$task_reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 82);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional string board_index = 11;
  let $board_index = message["board_index"];
  if ($board_index !== undefined) {
    writeVarint32(bb, 90);
    writeString(bb, $board_index);
  }
}

// oxfmt-ignore
export function decodeS2C_FogBoardShadeCheck_Res(binary: Uint8Array): S2C_FogBoardShadeCheck_Res {
  return _decodeS2C_FogBoardShadeCheck_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_FogBoardShadeCheck_Res(bb: ByteBuffer): S2C_FogBoardShadeCheck_Res {
  let message: S2C_FogBoardShadeCheck_Res = {} as S2C_FogBoardShadeCheck_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 season = 1;
      case 1: {
        message["season"] = readVarint32(bb);
        break;
      }

      // optional int64 end_time = 2;
      case 2: {
        message["end_time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated FogBoardGridData fog_maps = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["fog_maps"] || (message["fog_maps"] = []);
        values.push(_decodeFogBoardGridData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int32 fog_bag_count = 4;
      case 4: {
        message["fog_bag_count"] = readVarint32(bb);
        break;
      }

      // optional int32 fog_bag_id = 5;
      case 5: {
        message["fog_bag_id"] = readVarint32(bb);
        break;
      }

      // repeated int32 fog_bag_array = 6;
      case 6: {
        let values = message["fog_bag_array"] || (message["fog_bag_array"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional int32 point = 7;
      case 7: {
        message["point"] = readVarint32(bb);
        break;
      }

      // repeated int32 reward = 8;
      case 8: {
        let values = message["reward"] || (message["reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional int32 task_point = 9;
      case 9: {
        message["task_point"] = readVarint32(bb);
        break;
      }

      // repeated int32 task_reward = 10;
      case 10: {
        let values = message["task_reward"] || (message["task_reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional string board_index = 11;
      case 11: {
        message["board_index"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_FogBoardPut_Req {
  dest?: number;
}

// oxfmt-ignore
export function encodeC2S_FogBoardPut_Req(message: C2S_FogBoardPut_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_FogBoardPut_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_FogBoardPut_Req(message: C2S_FogBoardPut_Req, bb: ByteBuffer): void {
  // optional uint32 dest = 1;
  let $dest = message["dest"];
  if ($dest !== undefined) {
    writeVarint32(bb, 8);
    writeVarint32(bb, $dest);
  }
}

// oxfmt-ignore
export function decodeC2S_FogBoardPut_Req(binary: Uint8Array): C2S_FogBoardPut_Req {
  return _decodeC2S_FogBoardPut_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_FogBoardPut_Req(bb: ByteBuffer): C2S_FogBoardPut_Req {
  let message: C2S_FogBoardPut_Req = {} as C2S_FogBoardPut_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint32 dest = 1;
      case 1: {
        message["dest"] = readVarint32(bb) >>> 0;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_FogBoardPut_Res {
  fog_maps?: FogBoardGridData[];
  fog_bag_count?: number;
  fog_bag_id?: number;
  fog_bag_array?: number[];
  point?: number;
  reward?: number[];
  task_vip?: number;
  task_point?: number;
  task_reward?: number[];
  task_vip_reward?: number[];
  show_items?: RewardData[];
}

// oxfmt-ignore
export function encodeS2C_FogBoardPut_Res(message: S2C_FogBoardPut_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_FogBoardPut_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_FogBoardPut_Res(message: S2C_FogBoardPut_Res, bb: ByteBuffer): void {
  // repeated FogBoardGridData fog_maps = 1;
  let array$fog_maps = message["fog_maps"];
  if (array$fog_maps !== undefined) {
    for (let value of array$fog_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeFogBoardGridData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int32 fog_bag_count = 2;
  let $fog_bag_count = message["fog_bag_count"];
  if ($fog_bag_count !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($fog_bag_count));
  }

  // optional int32 fog_bag_id = 3;
  let $fog_bag_id = message["fog_bag_id"];
  if ($fog_bag_id !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, intToLong($fog_bag_id));
  }

  // repeated int32 fog_bag_array = 4;
  let array$fog_bag_array = message["fog_bag_array"];
  if (array$fog_bag_array !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$fog_bag_array) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 34);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int32 point = 5;
  let $point = message["point"];
  if ($point !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, intToLong($point));
  }

  // repeated int32 reward = 6;
  let array$reward = message["reward"];
  if (array$reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 50);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int32 task_vip = 7;
  let $task_vip = message["task_vip"];
  if ($task_vip !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, intToLong($task_vip));
  }

  // optional int32 task_point = 8;
  let $task_point = message["task_point"];
  if ($task_point !== undefined) {
    writeVarint32(bb, 64);
    writeVarint64(bb, intToLong($task_point));
  }

  // repeated int32 task_reward = 9;
  let array$task_reward = message["task_reward"];
  if (array$task_reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$task_reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 74);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // repeated int32 task_vip_reward = 10;
  let array$task_vip_reward = message["task_vip_reward"];
  if (array$task_vip_reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$task_vip_reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 82);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // repeated RewardData show_items = 11;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 90);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_FogBoardPut_Res(binary: Uint8Array): S2C_FogBoardPut_Res {
  return _decodeS2C_FogBoardPut_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_FogBoardPut_Res(bb: ByteBuffer): S2C_FogBoardPut_Res {
  let message: S2C_FogBoardPut_Res = {} as S2C_FogBoardPut_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated FogBoardGridData fog_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["fog_maps"] || (message["fog_maps"] = []);
        values.push(_decodeFogBoardGridData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int32 fog_bag_count = 2;
      case 2: {
        message["fog_bag_count"] = readVarint32(bb);
        break;
      }

      // optional int32 fog_bag_id = 3;
      case 3: {
        message["fog_bag_id"] = readVarint32(bb);
        break;
      }

      // repeated int32 fog_bag_array = 4;
      case 4: {
        let values = message["fog_bag_array"] || (message["fog_bag_array"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional int32 point = 5;
      case 5: {
        message["point"] = readVarint32(bb);
        break;
      }

      // repeated int32 reward = 6;
      case 6: {
        let values = message["reward"] || (message["reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional int32 task_vip = 7;
      case 7: {
        message["task_vip"] = readVarint32(bb);
        break;
      }

      // optional int32 task_point = 8;
      case 8: {
        message["task_point"] = readVarint32(bb);
        break;
      }

      // repeated int32 task_reward = 9;
      case 9: {
        let values = message["task_reward"] || (message["task_reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // repeated int32 task_vip_reward = 10;
      case 10: {
        let values = message["task_vip_reward"] || (message["task_vip_reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // repeated RewardData show_items = 11;
      case 11: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_FogBoardMove_Req {
  source?: Long;
  dest?: number;
}

// oxfmt-ignore
export function encodeC2S_FogBoardMove_Req(message: C2S_FogBoardMove_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_FogBoardMove_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_FogBoardMove_Req(message: C2S_FogBoardMove_Req, bb: ByteBuffer): void {
  // optional int64 source = 1;
  let $source = message["source"];
  if ($source !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $source);
  }

  // optional uint32 dest = 2;
  let $dest = message["dest"];
  if ($dest !== undefined) {
    writeVarint32(bb, 16);
    writeVarint32(bb, $dest);
  }
}

// oxfmt-ignore
export function decodeC2S_FogBoardMove_Req(binary: Uint8Array): C2S_FogBoardMove_Req {
  return _decodeC2S_FogBoardMove_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_FogBoardMove_Req(bb: ByteBuffer): C2S_FogBoardMove_Req {
  let message: C2S_FogBoardMove_Req = {} as C2S_FogBoardMove_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 source = 1;
      case 1: {
        message["source"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional uint32 dest = 2;
      case 2: {
        message["dest"] = readVarint32(bb) >>> 0;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_FogBoardMove_Res {
  fog_maps?: FogBoardGridData[];
  fog_bag_count?: number;
  fog_bag_id?: number;
  fog_bag_array?: number[];
  point?: number;
  reward?: number[];
  task_vip?: number;
  task_point?: number;
  task_reward?: number[];
  task_vip_reward?: number[];
  show_items?: RewardData[];
}

// oxfmt-ignore
export function encodeS2C_FogBoardMove_Res(message: S2C_FogBoardMove_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_FogBoardMove_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_FogBoardMove_Res(message: S2C_FogBoardMove_Res, bb: ByteBuffer): void {
  // repeated FogBoardGridData fog_maps = 1;
  let array$fog_maps = message["fog_maps"];
  if (array$fog_maps !== undefined) {
    for (let value of array$fog_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeFogBoardGridData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int32 fog_bag_count = 2;
  let $fog_bag_count = message["fog_bag_count"];
  if ($fog_bag_count !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($fog_bag_count));
  }

  // optional int32 fog_bag_id = 3;
  let $fog_bag_id = message["fog_bag_id"];
  if ($fog_bag_id !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, intToLong($fog_bag_id));
  }

  // repeated int32 fog_bag_array = 4;
  let array$fog_bag_array = message["fog_bag_array"];
  if (array$fog_bag_array !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$fog_bag_array) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 34);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int32 point = 5;
  let $point = message["point"];
  if ($point !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, intToLong($point));
  }

  // repeated int32 reward = 6;
  let array$reward = message["reward"];
  if (array$reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 50);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int32 task_vip = 7;
  let $task_vip = message["task_vip"];
  if ($task_vip !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, intToLong($task_vip));
  }

  // optional int32 task_point = 8;
  let $task_point = message["task_point"];
  if ($task_point !== undefined) {
    writeVarint32(bb, 64);
    writeVarint64(bb, intToLong($task_point));
  }

  // repeated int32 task_reward = 9;
  let array$task_reward = message["task_reward"];
  if (array$task_reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$task_reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 74);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // repeated int32 task_vip_reward = 10;
  let array$task_vip_reward = message["task_vip_reward"];
  if (array$task_vip_reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$task_vip_reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 82);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // repeated RewardData show_items = 11;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 90);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_FogBoardMove_Res(binary: Uint8Array): S2C_FogBoardMove_Res {
  return _decodeS2C_FogBoardMove_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_FogBoardMove_Res(bb: ByteBuffer): S2C_FogBoardMove_Res {
  let message: S2C_FogBoardMove_Res = {} as S2C_FogBoardMove_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated FogBoardGridData fog_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["fog_maps"] || (message["fog_maps"] = []);
        values.push(_decodeFogBoardGridData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int32 fog_bag_count = 2;
      case 2: {
        message["fog_bag_count"] = readVarint32(bb);
        break;
      }

      // optional int32 fog_bag_id = 3;
      case 3: {
        message["fog_bag_id"] = readVarint32(bb);
        break;
      }

      // repeated int32 fog_bag_array = 4;
      case 4: {
        let values = message["fog_bag_array"] || (message["fog_bag_array"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional int32 point = 5;
      case 5: {
        message["point"] = readVarint32(bb);
        break;
      }

      // repeated int32 reward = 6;
      case 6: {
        let values = message["reward"] || (message["reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional int32 task_vip = 7;
      case 7: {
        message["task_vip"] = readVarint32(bb);
        break;
      }

      // optional int32 task_point = 8;
      case 8: {
        message["task_point"] = readVarint32(bb);
        break;
      }

      // repeated int32 task_reward = 9;
      case 9: {
        let values = message["task_reward"] || (message["task_reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // repeated int32 task_vip_reward = 10;
      case 10: {
        let values = message["task_vip_reward"] || (message["task_vip_reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // repeated RewardData show_items = 11;
      case 11: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_FogBoardDig_Req {
  gitemid?: Long;
}

// oxfmt-ignore
export function encodeC2S_FogBoardDig_Req(message: C2S_FogBoardDig_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_FogBoardDig_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_FogBoardDig_Req(message: C2S_FogBoardDig_Req, bb: ByteBuffer): void {
  // optional int64 gitemid = 1;
  let $gitemid = message["gitemid"];
  if ($gitemid !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $gitemid);
  }
}

// oxfmt-ignore
export function decodeC2S_FogBoardDig_Req(binary: Uint8Array): C2S_FogBoardDig_Req {
  return _decodeC2S_FogBoardDig_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_FogBoardDig_Req(bb: ByteBuffer): C2S_FogBoardDig_Req {
  let message: C2S_FogBoardDig_Req = {} as C2S_FogBoardDig_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 gitemid = 1;
      case 1: {
        message["gitemid"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_FogBoardDig_Res {
  fog_maps?: FogBoardGridData[];
  fog_bag_count?: number;
  fog_bag_id?: number;
  fog_bag_array?: number[];
  point?: number;
  reward?: number[];
  task_vip?: number;
  task_point?: number;
  task_reward?: number[];
  task_vip_reward?: number[];
  show_items?: RewardData[];
}

// oxfmt-ignore
export function encodeS2C_FogBoardDig_Res(message: S2C_FogBoardDig_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_FogBoardDig_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_FogBoardDig_Res(message: S2C_FogBoardDig_Res, bb: ByteBuffer): void {
  // repeated FogBoardGridData fog_maps = 1;
  let array$fog_maps = message["fog_maps"];
  if (array$fog_maps !== undefined) {
    for (let value of array$fog_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeFogBoardGridData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int32 fog_bag_count = 2;
  let $fog_bag_count = message["fog_bag_count"];
  if ($fog_bag_count !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($fog_bag_count));
  }

  // optional int32 fog_bag_id = 3;
  let $fog_bag_id = message["fog_bag_id"];
  if ($fog_bag_id !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, intToLong($fog_bag_id));
  }

  // repeated int32 fog_bag_array = 4;
  let array$fog_bag_array = message["fog_bag_array"];
  if (array$fog_bag_array !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$fog_bag_array) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 34);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int32 point = 5;
  let $point = message["point"];
  if ($point !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, intToLong($point));
  }

  // repeated int32 reward = 6;
  let array$reward = message["reward"];
  if (array$reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 50);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int32 task_vip = 7;
  let $task_vip = message["task_vip"];
  if ($task_vip !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, intToLong($task_vip));
  }

  // optional int32 task_point = 8;
  let $task_point = message["task_point"];
  if ($task_point !== undefined) {
    writeVarint32(bb, 64);
    writeVarint64(bb, intToLong($task_point));
  }

  // repeated int32 task_reward = 9;
  let array$task_reward = message["task_reward"];
  if (array$task_reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$task_reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 74);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // repeated int32 task_vip_reward = 10;
  let array$task_vip_reward = message["task_vip_reward"];
  if (array$task_vip_reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$task_vip_reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 82);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // repeated RewardData show_items = 11;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 90);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_FogBoardDig_Res(binary: Uint8Array): S2C_FogBoardDig_Res {
  return _decodeS2C_FogBoardDig_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_FogBoardDig_Res(bb: ByteBuffer): S2C_FogBoardDig_Res {
  let message: S2C_FogBoardDig_Res = {} as S2C_FogBoardDig_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated FogBoardGridData fog_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["fog_maps"] || (message["fog_maps"] = []);
        values.push(_decodeFogBoardGridData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int32 fog_bag_count = 2;
      case 2: {
        message["fog_bag_count"] = readVarint32(bb);
        break;
      }

      // optional int32 fog_bag_id = 3;
      case 3: {
        message["fog_bag_id"] = readVarint32(bb);
        break;
      }

      // repeated int32 fog_bag_array = 4;
      case 4: {
        let values = message["fog_bag_array"] || (message["fog_bag_array"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional int32 point = 5;
      case 5: {
        message["point"] = readVarint32(bb);
        break;
      }

      // repeated int32 reward = 6;
      case 6: {
        let values = message["reward"] || (message["reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional int32 task_vip = 7;
      case 7: {
        message["task_vip"] = readVarint32(bb);
        break;
      }

      // optional int32 task_point = 8;
      case 8: {
        message["task_point"] = readVarint32(bb);
        break;
      }

      // repeated int32 task_reward = 9;
      case 9: {
        let values = message["task_reward"] || (message["task_reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // repeated int32 task_vip_reward = 10;
      case 10: {
        let values = message["task_vip_reward"] || (message["task_vip_reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // repeated RewardData show_items = 11;
      case 11: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_FogBoardConsume_Req {
  gitemid?: Long;
}

// oxfmt-ignore
export function encodeC2S_FogBoardConsume_Req(message: C2S_FogBoardConsume_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_FogBoardConsume_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_FogBoardConsume_Req(message: C2S_FogBoardConsume_Req, bb: ByteBuffer): void {
  // optional int64 gitemid = 1;
  let $gitemid = message["gitemid"];
  if ($gitemid !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $gitemid);
  }
}

// oxfmt-ignore
export function decodeC2S_FogBoardConsume_Req(binary: Uint8Array): C2S_FogBoardConsume_Req {
  return _decodeC2S_FogBoardConsume_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_FogBoardConsume_Req(bb: ByteBuffer): C2S_FogBoardConsume_Req {
  let message: C2S_FogBoardConsume_Req = {} as C2S_FogBoardConsume_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 gitemid = 1;
      case 1: {
        message["gitemid"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_FogBoardConsume_Res {
  fog_maps?: FogBoardGridData[];
  fog_bag_count?: number;
  fog_bag_id?: number;
  fog_bag_array?: number[];
  point?: number;
  reward?: number[];
  task_vip?: number;
  task_point?: number;
  task_reward?: number[];
  task_vip_reward?: number[];
  show_items?: RewardData[];
}

// oxfmt-ignore
export function encodeS2C_FogBoardConsume_Res(message: S2C_FogBoardConsume_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_FogBoardConsume_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_FogBoardConsume_Res(message: S2C_FogBoardConsume_Res, bb: ByteBuffer): void {
  // repeated FogBoardGridData fog_maps = 1;
  let array$fog_maps = message["fog_maps"];
  if (array$fog_maps !== undefined) {
    for (let value of array$fog_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeFogBoardGridData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int32 fog_bag_count = 2;
  let $fog_bag_count = message["fog_bag_count"];
  if ($fog_bag_count !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($fog_bag_count));
  }

  // optional int32 fog_bag_id = 3;
  let $fog_bag_id = message["fog_bag_id"];
  if ($fog_bag_id !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, intToLong($fog_bag_id));
  }

  // repeated int32 fog_bag_array = 4;
  let array$fog_bag_array = message["fog_bag_array"];
  if (array$fog_bag_array !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$fog_bag_array) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 34);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int32 point = 5;
  let $point = message["point"];
  if ($point !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, intToLong($point));
  }

  // repeated int32 reward = 6;
  let array$reward = message["reward"];
  if (array$reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 50);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int32 task_vip = 7;
  let $task_vip = message["task_vip"];
  if ($task_vip !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, intToLong($task_vip));
  }

  // optional int32 task_point = 8;
  let $task_point = message["task_point"];
  if ($task_point !== undefined) {
    writeVarint32(bb, 64);
    writeVarint64(bb, intToLong($task_point));
  }

  // repeated int32 task_reward = 9;
  let array$task_reward = message["task_reward"];
  if (array$task_reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$task_reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 74);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // repeated int32 task_vip_reward = 10;
  let array$task_vip_reward = message["task_vip_reward"];
  if (array$task_vip_reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$task_vip_reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 82);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // repeated RewardData show_items = 11;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 90);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_FogBoardConsume_Res(binary: Uint8Array): S2C_FogBoardConsume_Res {
  return _decodeS2C_FogBoardConsume_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_FogBoardConsume_Res(bb: ByteBuffer): S2C_FogBoardConsume_Res {
  let message: S2C_FogBoardConsume_Res = {} as S2C_FogBoardConsume_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated FogBoardGridData fog_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["fog_maps"] || (message["fog_maps"] = []);
        values.push(_decodeFogBoardGridData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int32 fog_bag_count = 2;
      case 2: {
        message["fog_bag_count"] = readVarint32(bb);
        break;
      }

      // optional int32 fog_bag_id = 3;
      case 3: {
        message["fog_bag_id"] = readVarint32(bb);
        break;
      }

      // repeated int32 fog_bag_array = 4;
      case 4: {
        let values = message["fog_bag_array"] || (message["fog_bag_array"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional int32 point = 5;
      case 5: {
        message["point"] = readVarint32(bb);
        break;
      }

      // repeated int32 reward = 6;
      case 6: {
        let values = message["reward"] || (message["reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional int32 task_vip = 7;
      case 7: {
        message["task_vip"] = readVarint32(bb);
        break;
      }

      // optional int32 task_point = 8;
      case 8: {
        message["task_point"] = readVarint32(bb);
        break;
      }

      // repeated int32 task_reward = 9;
      case 9: {
        let values = message["task_reward"] || (message["task_reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // repeated int32 task_vip_reward = 10;
      case 10: {
        let values = message["task_vip_reward"] || (message["task_vip_reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // repeated RewardData show_items = 11;
      case 11: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_FogBoardMerge_Req {
  source?: Long;
  dest?: Long;
}

// oxfmt-ignore
export function encodeC2S_FogBoardMerge_Req(message: C2S_FogBoardMerge_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_FogBoardMerge_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_FogBoardMerge_Req(message: C2S_FogBoardMerge_Req, bb: ByteBuffer): void {
  // optional int64 source = 1;
  let $source = message["source"];
  if ($source !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $source);
  }

  // optional int64 dest = 2;
  let $dest = message["dest"];
  if ($dest !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $dest);
  }
}

// oxfmt-ignore
export function decodeC2S_FogBoardMerge_Req(binary: Uint8Array): C2S_FogBoardMerge_Req {
  return _decodeC2S_FogBoardMerge_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_FogBoardMerge_Req(bb: ByteBuffer): C2S_FogBoardMerge_Req {
  let message: C2S_FogBoardMerge_Req = {} as C2S_FogBoardMerge_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 source = 1;
      case 1: {
        message["source"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 dest = 2;
      case 2: {
        message["dest"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_FogBoardMerge_Res {
  fog_maps?: FogBoardGridData[];
  fog_bag_count?: number;
  fog_bag_id?: number;
  fog_bag_array?: number[];
  point?: number;
  reward?: number[];
  task_vip?: number;
  task_point?: number;
  task_reward?: number[];
  task_vip_reward?: number[];
  show_items?: RewardData[];
}

// oxfmt-ignore
export function encodeS2C_FogBoardMerge_Res(message: S2C_FogBoardMerge_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_FogBoardMerge_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_FogBoardMerge_Res(message: S2C_FogBoardMerge_Res, bb: ByteBuffer): void {
  // repeated FogBoardGridData fog_maps = 1;
  let array$fog_maps = message["fog_maps"];
  if (array$fog_maps !== undefined) {
    for (let value of array$fog_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeFogBoardGridData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int32 fog_bag_count = 2;
  let $fog_bag_count = message["fog_bag_count"];
  if ($fog_bag_count !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($fog_bag_count));
  }

  // optional int32 fog_bag_id = 3;
  let $fog_bag_id = message["fog_bag_id"];
  if ($fog_bag_id !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, intToLong($fog_bag_id));
  }

  // repeated int32 fog_bag_array = 4;
  let array$fog_bag_array = message["fog_bag_array"];
  if (array$fog_bag_array !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$fog_bag_array) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 34);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int32 point = 5;
  let $point = message["point"];
  if ($point !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, intToLong($point));
  }

  // repeated int32 reward = 6;
  let array$reward = message["reward"];
  if (array$reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 50);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int32 task_vip = 7;
  let $task_vip = message["task_vip"];
  if ($task_vip !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, intToLong($task_vip));
  }

  // optional int32 task_point = 8;
  let $task_point = message["task_point"];
  if ($task_point !== undefined) {
    writeVarint32(bb, 64);
    writeVarint64(bb, intToLong($task_point));
  }

  // repeated int32 task_reward = 9;
  let array$task_reward = message["task_reward"];
  if (array$task_reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$task_reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 74);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // repeated int32 task_vip_reward = 10;
  let array$task_vip_reward = message["task_vip_reward"];
  if (array$task_vip_reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$task_vip_reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 82);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // repeated RewardData show_items = 11;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 90);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_FogBoardMerge_Res(binary: Uint8Array): S2C_FogBoardMerge_Res {
  return _decodeS2C_FogBoardMerge_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_FogBoardMerge_Res(bb: ByteBuffer): S2C_FogBoardMerge_Res {
  let message: S2C_FogBoardMerge_Res = {} as S2C_FogBoardMerge_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated FogBoardGridData fog_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["fog_maps"] || (message["fog_maps"] = []);
        values.push(_decodeFogBoardGridData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int32 fog_bag_count = 2;
      case 2: {
        message["fog_bag_count"] = readVarint32(bb);
        break;
      }

      // optional int32 fog_bag_id = 3;
      case 3: {
        message["fog_bag_id"] = readVarint32(bb);
        break;
      }

      // repeated int32 fog_bag_array = 4;
      case 4: {
        let values = message["fog_bag_array"] || (message["fog_bag_array"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional int32 point = 5;
      case 5: {
        message["point"] = readVarint32(bb);
        break;
      }

      // repeated int32 reward = 6;
      case 6: {
        let values = message["reward"] || (message["reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional int32 task_vip = 7;
      case 7: {
        message["task_vip"] = readVarint32(bb);
        break;
      }

      // optional int32 task_point = 8;
      case 8: {
        message["task_point"] = readVarint32(bb);
        break;
      }

      // repeated int32 task_reward = 9;
      case 9: {
        let values = message["task_reward"] || (message["task_reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // repeated int32 task_vip_reward = 10;
      case 10: {
        let values = message["task_vip_reward"] || (message["task_vip_reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // repeated RewardData show_items = 11;
      case 11: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_FogBoardAutoMerge_Req {
}

// oxfmt-ignore
export function encodeC2S_FogBoardAutoMerge_Req(message: C2S_FogBoardAutoMerge_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_FogBoardAutoMerge_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_FogBoardAutoMerge_Req(_message: C2S_FogBoardAutoMerge_Req, _bb: ByteBuffer): void {}

// oxfmt-ignore
export function decodeC2S_FogBoardAutoMerge_Req(binary: Uint8Array): C2S_FogBoardAutoMerge_Req {
  return _decodeC2S_FogBoardAutoMerge_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_FogBoardAutoMerge_Req(bb: ByteBuffer): C2S_FogBoardAutoMerge_Req {
  let message: C2S_FogBoardAutoMerge_Req = {} as C2S_FogBoardAutoMerge_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_FogBoardAutoMerge_Res {
  before?: FogBoardGridData[];
  after?: FogBoardGridData[];
  reveal?: FogBoardGridData[];
}

// oxfmt-ignore
export function encodeS2C_FogBoardAutoMerge_Res(message: S2C_FogBoardAutoMerge_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_FogBoardAutoMerge_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_FogBoardAutoMerge_Res(message: S2C_FogBoardAutoMerge_Res, bb: ByteBuffer): void {
  // repeated FogBoardGridData before = 1;
  let array$before = message["before"];
  if (array$before !== undefined) {
    for (let value of array$before) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeFogBoardGridData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated FogBoardGridData after = 2;
  let array$after = message["after"];
  if (array$after !== undefined) {
    for (let value of array$after) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeFogBoardGridData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated FogBoardGridData reveal = 3;
  let array$reveal = message["reveal"];
  if (array$reveal !== undefined) {
    for (let value of array$reveal) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeFogBoardGridData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_FogBoardAutoMerge_Res(binary: Uint8Array): S2C_FogBoardAutoMerge_Res {
  return _decodeS2C_FogBoardAutoMerge_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_FogBoardAutoMerge_Res(bb: ByteBuffer): S2C_FogBoardAutoMerge_Res {
  let message: S2C_FogBoardAutoMerge_Res = {} as S2C_FogBoardAutoMerge_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated FogBoardGridData before = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["before"] || (message["before"] = []);
        values.push(_decodeFogBoardGridData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated FogBoardGridData after = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["after"] || (message["after"] = []);
        values.push(_decodeFogBoardGridData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated FogBoardGridData reveal = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["reveal"] || (message["reveal"] = []);
        values.push(_decodeFogBoardGridData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_FogBoardBuild_Req {
  id?: number;
  source?: number;
  dest?: number;
}

// oxfmt-ignore
export function encodeC2S_FogBoardBuild_Req(message: C2S_FogBoardBuild_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_FogBoardBuild_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_FogBoardBuild_Req(message: C2S_FogBoardBuild_Req, bb: ByteBuffer): void {
  // optional int32 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($id));
  }

  // optional uint32 source = 2;
  let $source = message["source"];
  if ($source !== undefined) {
    writeVarint32(bb, 16);
    writeVarint32(bb, $source);
  }

  // optional uint32 dest = 3;
  let $dest = message["dest"];
  if ($dest !== undefined) {
    writeVarint32(bb, 24);
    writeVarint32(bb, $dest);
  }
}

// oxfmt-ignore
export function decodeC2S_FogBoardBuild_Req(binary: Uint8Array): C2S_FogBoardBuild_Req {
  return _decodeC2S_FogBoardBuild_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_FogBoardBuild_Req(bb: ByteBuffer): C2S_FogBoardBuild_Req {
  let message: C2S_FogBoardBuild_Req = {} as C2S_FogBoardBuild_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 id = 1;
      case 1: {
        message["id"] = readVarint32(bb);
        break;
      }

      // optional uint32 source = 2;
      case 2: {
        message["source"] = readVarint32(bb) >>> 0;
        break;
      }

      // optional uint32 dest = 3;
      case 3: {
        message["dest"] = readVarint32(bb) >>> 0;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_FogBoardBuild_Res {
  fog_maps?: FogBoardGridData[];
  fog_bag_count?: number;
  fog_bag_id?: number;
  fog_bag_array?: number[];
  point?: number;
  reward?: number[];
  task_vip?: number;
  task_point?: number;
  task_reward?: number[];
  task_vip_reward?: number[];
  show_items?: RewardData[];
}

// oxfmt-ignore
export function encodeS2C_FogBoardBuild_Res(message: S2C_FogBoardBuild_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_FogBoardBuild_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_FogBoardBuild_Res(message: S2C_FogBoardBuild_Res, bb: ByteBuffer): void {
  // repeated FogBoardGridData fog_maps = 1;
  let array$fog_maps = message["fog_maps"];
  if (array$fog_maps !== undefined) {
    for (let value of array$fog_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeFogBoardGridData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int32 fog_bag_count = 2;
  let $fog_bag_count = message["fog_bag_count"];
  if ($fog_bag_count !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($fog_bag_count));
  }

  // optional int32 fog_bag_id = 3;
  let $fog_bag_id = message["fog_bag_id"];
  if ($fog_bag_id !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, intToLong($fog_bag_id));
  }

  // repeated int32 fog_bag_array = 4;
  let array$fog_bag_array = message["fog_bag_array"];
  if (array$fog_bag_array !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$fog_bag_array) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 34);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int32 point = 5;
  let $point = message["point"];
  if ($point !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, intToLong($point));
  }

  // repeated int32 reward = 6;
  let array$reward = message["reward"];
  if (array$reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 50);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int32 task_vip = 7;
  let $task_vip = message["task_vip"];
  if ($task_vip !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, intToLong($task_vip));
  }

  // optional int32 task_point = 8;
  let $task_point = message["task_point"];
  if ($task_point !== undefined) {
    writeVarint32(bb, 64);
    writeVarint64(bb, intToLong($task_point));
  }

  // repeated int32 task_reward = 9;
  let array$task_reward = message["task_reward"];
  if (array$task_reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$task_reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 74);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // repeated int32 task_vip_reward = 10;
  let array$task_vip_reward = message["task_vip_reward"];
  if (array$task_vip_reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$task_vip_reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 82);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // repeated RewardData show_items = 11;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 90);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_FogBoardBuild_Res(binary: Uint8Array): S2C_FogBoardBuild_Res {
  return _decodeS2C_FogBoardBuild_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_FogBoardBuild_Res(bb: ByteBuffer): S2C_FogBoardBuild_Res {
  let message: S2C_FogBoardBuild_Res = {} as S2C_FogBoardBuild_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated FogBoardGridData fog_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["fog_maps"] || (message["fog_maps"] = []);
        values.push(_decodeFogBoardGridData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int32 fog_bag_count = 2;
      case 2: {
        message["fog_bag_count"] = readVarint32(bb);
        break;
      }

      // optional int32 fog_bag_id = 3;
      case 3: {
        message["fog_bag_id"] = readVarint32(bb);
        break;
      }

      // repeated int32 fog_bag_array = 4;
      case 4: {
        let values = message["fog_bag_array"] || (message["fog_bag_array"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional int32 point = 5;
      case 5: {
        message["point"] = readVarint32(bb);
        break;
      }

      // repeated int32 reward = 6;
      case 6: {
        let values = message["reward"] || (message["reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional int32 task_vip = 7;
      case 7: {
        message["task_vip"] = readVarint32(bb);
        break;
      }

      // optional int32 task_point = 8;
      case 8: {
        message["task_point"] = readVarint32(bb);
        break;
      }

      // repeated int32 task_reward = 9;
      case 9: {
        let values = message["task_reward"] || (message["task_reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // repeated int32 task_vip_reward = 10;
      case 10: {
        let values = message["task_vip_reward"] || (message["task_vip_reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // repeated RewardData show_items = 11;
      case 11: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_FogBoardReward_Req {
  id?: number;
}

// oxfmt-ignore
export function encodeC2S_FogBoardReward_Req(message: C2S_FogBoardReward_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_FogBoardReward_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_FogBoardReward_Req(message: C2S_FogBoardReward_Req, bb: ByteBuffer): void {
  // optional int32 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($id));
  }
}

// oxfmt-ignore
export function decodeC2S_FogBoardReward_Req(binary: Uint8Array): C2S_FogBoardReward_Req {
  return _decodeC2S_FogBoardReward_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_FogBoardReward_Req(bb: ByteBuffer): C2S_FogBoardReward_Req {
  let message: C2S_FogBoardReward_Req = {} as C2S_FogBoardReward_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 id = 1;
      case 1: {
        message["id"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_FogBoardReward_Res {
  fog_maps?: FogBoardGridData[];
  fog_bag_count?: number;
  fog_bag_id?: number;
  fog_bag_array?: number[];
  point?: number;
  reward?: number[];
  task_vip?: number;
  task_point?: number;
  task_reward?: number[];
  task_vip_reward?: number[];
  show_items?: RewardData[];
}

// oxfmt-ignore
export function encodeS2C_FogBoardReward_Res(message: S2C_FogBoardReward_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_FogBoardReward_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_FogBoardReward_Res(message: S2C_FogBoardReward_Res, bb: ByteBuffer): void {
  // repeated FogBoardGridData fog_maps = 1;
  let array$fog_maps = message["fog_maps"];
  if (array$fog_maps !== undefined) {
    for (let value of array$fog_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeFogBoardGridData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int32 fog_bag_count = 2;
  let $fog_bag_count = message["fog_bag_count"];
  if ($fog_bag_count !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($fog_bag_count));
  }

  // optional int32 fog_bag_id = 3;
  let $fog_bag_id = message["fog_bag_id"];
  if ($fog_bag_id !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, intToLong($fog_bag_id));
  }

  // repeated int32 fog_bag_array = 4;
  let array$fog_bag_array = message["fog_bag_array"];
  if (array$fog_bag_array !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$fog_bag_array) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 34);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int32 point = 5;
  let $point = message["point"];
  if ($point !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, intToLong($point));
  }

  // repeated int32 reward = 6;
  let array$reward = message["reward"];
  if (array$reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 50);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int32 task_vip = 7;
  let $task_vip = message["task_vip"];
  if ($task_vip !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, intToLong($task_vip));
  }

  // optional int32 task_point = 8;
  let $task_point = message["task_point"];
  if ($task_point !== undefined) {
    writeVarint32(bb, 64);
    writeVarint64(bb, intToLong($task_point));
  }

  // repeated int32 task_reward = 9;
  let array$task_reward = message["task_reward"];
  if (array$task_reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$task_reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 74);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // repeated int32 task_vip_reward = 10;
  let array$task_vip_reward = message["task_vip_reward"];
  if (array$task_vip_reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$task_vip_reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 82);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // repeated RewardData show_items = 11;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 90);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_FogBoardReward_Res(binary: Uint8Array): S2C_FogBoardReward_Res {
  return _decodeS2C_FogBoardReward_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_FogBoardReward_Res(bb: ByteBuffer): S2C_FogBoardReward_Res {
  let message: S2C_FogBoardReward_Res = {} as S2C_FogBoardReward_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated FogBoardGridData fog_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["fog_maps"] || (message["fog_maps"] = []);
        values.push(_decodeFogBoardGridData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int32 fog_bag_count = 2;
      case 2: {
        message["fog_bag_count"] = readVarint32(bb);
        break;
      }

      // optional int32 fog_bag_id = 3;
      case 3: {
        message["fog_bag_id"] = readVarint32(bb);
        break;
      }

      // repeated int32 fog_bag_array = 4;
      case 4: {
        let values = message["fog_bag_array"] || (message["fog_bag_array"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional int32 point = 5;
      case 5: {
        message["point"] = readVarint32(bb);
        break;
      }

      // repeated int32 reward = 6;
      case 6: {
        let values = message["reward"] || (message["reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional int32 task_vip = 7;
      case 7: {
        message["task_vip"] = readVarint32(bb);
        break;
      }

      // optional int32 task_point = 8;
      case 8: {
        message["task_point"] = readVarint32(bb);
        break;
      }

      // repeated int32 task_reward = 9;
      case 9: {
        let values = message["task_reward"] || (message["task_reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // repeated int32 task_vip_reward = 10;
      case 10: {
        let values = message["task_vip_reward"] || (message["task_vip_reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // repeated RewardData show_items = 11;
      case 11: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_FogBoardTaskReward_Req {
  id?: number;
  type?: number;
}

// oxfmt-ignore
export function encodeC2S_FogBoardTaskReward_Req(message: C2S_FogBoardTaskReward_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_FogBoardTaskReward_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_FogBoardTaskReward_Req(message: C2S_FogBoardTaskReward_Req, bb: ByteBuffer): void {
  // optional int32 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($id));
  }

  // optional int32 type = 2;
  let $type = message["type"];
  if ($type !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($type));
  }
}

// oxfmt-ignore
export function decodeC2S_FogBoardTaskReward_Req(binary: Uint8Array): C2S_FogBoardTaskReward_Req {
  return _decodeC2S_FogBoardTaskReward_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_FogBoardTaskReward_Req(bb: ByteBuffer): C2S_FogBoardTaskReward_Req {
  let message: C2S_FogBoardTaskReward_Req = {} as C2S_FogBoardTaskReward_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 id = 1;
      case 1: {
        message["id"] = readVarint32(bb);
        break;
      }

      // optional int32 type = 2;
      case 2: {
        message["type"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_FogBoardTaskReward_Res {
  fog_maps?: FogBoardGridData[];
  fog_bag_count?: number;
  fog_bag_id?: number;
  fog_bag_array?: number[];
  point?: number;
  reward?: number[];
  task_vip?: number;
  task_point?: number;
  task_reward?: number[];
  task_vip_reward?: number[];
  show_items?: RewardData[];
}

// oxfmt-ignore
export function encodeS2C_FogBoardTaskReward_Res(message: S2C_FogBoardTaskReward_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_FogBoardTaskReward_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_FogBoardTaskReward_Res(message: S2C_FogBoardTaskReward_Res, bb: ByteBuffer): void {
  // repeated FogBoardGridData fog_maps = 1;
  let array$fog_maps = message["fog_maps"];
  if (array$fog_maps !== undefined) {
    for (let value of array$fog_maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeFogBoardGridData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int32 fog_bag_count = 2;
  let $fog_bag_count = message["fog_bag_count"];
  if ($fog_bag_count !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($fog_bag_count));
  }

  // optional int32 fog_bag_id = 3;
  let $fog_bag_id = message["fog_bag_id"];
  if ($fog_bag_id !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, intToLong($fog_bag_id));
  }

  // repeated int32 fog_bag_array = 4;
  let array$fog_bag_array = message["fog_bag_array"];
  if (array$fog_bag_array !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$fog_bag_array) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 34);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int32 point = 5;
  let $point = message["point"];
  if ($point !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, intToLong($point));
  }

  // repeated int32 reward = 6;
  let array$reward = message["reward"];
  if (array$reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 50);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // optional int32 task_vip = 7;
  let $task_vip = message["task_vip"];
  if ($task_vip !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, intToLong($task_vip));
  }

  // optional int32 task_point = 8;
  let $task_point = message["task_point"];
  if ($task_point !== undefined) {
    writeVarint32(bb, 64);
    writeVarint64(bb, intToLong($task_point));
  }

  // repeated int32 task_reward = 9;
  let array$task_reward = message["task_reward"];
  if (array$task_reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$task_reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 74);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // repeated int32 task_vip_reward = 10;
  let array$task_vip_reward = message["task_vip_reward"];
  if (array$task_vip_reward !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$task_vip_reward) {
      writeVarint64(packed, intToLong(value));
    }
    writeVarint32(bb, 82);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }

  // repeated RewardData show_items = 11;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 90);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_FogBoardTaskReward_Res(binary: Uint8Array): S2C_FogBoardTaskReward_Res {
  return _decodeS2C_FogBoardTaskReward_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_FogBoardTaskReward_Res(bb: ByteBuffer): S2C_FogBoardTaskReward_Res {
  let message: S2C_FogBoardTaskReward_Res = {} as S2C_FogBoardTaskReward_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated FogBoardGridData fog_maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["fog_maps"] || (message["fog_maps"] = []);
        values.push(_decodeFogBoardGridData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int32 fog_bag_count = 2;
      case 2: {
        message["fog_bag_count"] = readVarint32(bb);
        break;
      }

      // optional int32 fog_bag_id = 3;
      case 3: {
        message["fog_bag_id"] = readVarint32(bb);
        break;
      }

      // repeated int32 fog_bag_array = 4;
      case 4: {
        let values = message["fog_bag_array"] || (message["fog_bag_array"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional int32 point = 5;
      case 5: {
        message["point"] = readVarint32(bb);
        break;
      }

      // repeated int32 reward = 6;
      case 6: {
        let values = message["reward"] || (message["reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // optional int32 task_vip = 7;
      case 7: {
        message["task_vip"] = readVarint32(bb);
        break;
      }

      // optional int32 task_point = 8;
      case 8: {
        message["task_point"] = readVarint32(bb);
        break;
      }

      // repeated int32 task_reward = 9;
      case 9: {
        let values = message["task_reward"] || (message["task_reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // repeated int32 task_vip_reward = 10;
      case 10: {
        let values = message["task_vip_reward"] || (message["task_vip_reward"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb));
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb));
        }
        break;
      }

      // repeated RewardData show_items = 11;
      case 11: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_FogBoardSeasonSettlement_Req {
}

// oxfmt-ignore
export function encodeC2S_FogBoardSeasonSettlement_Req(message: C2S_FogBoardSeasonSettlement_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_FogBoardSeasonSettlement_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_FogBoardSeasonSettlement_Req(_message: C2S_FogBoardSeasonSettlement_Req, _bb: ByteBuffer): void {}

// oxfmt-ignore
export function decodeC2S_FogBoardSeasonSettlement_Req(binary: Uint8Array): C2S_FogBoardSeasonSettlement_Req {
  return _decodeC2S_FogBoardSeasonSettlement_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_FogBoardSeasonSettlement_Req(bb: ByteBuffer): C2S_FogBoardSeasonSettlement_Req {
  let message: C2S_FogBoardSeasonSettlement_Req = {} as C2S_FogBoardSeasonSettlement_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_FogBoardSeasonSettlement_Res {
  reward_info?: ActivityRewardShowRes[];
}

// oxfmt-ignore
export function encodeS2C_FogBoardSeasonSettlement_Res(message: S2C_FogBoardSeasonSettlement_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_FogBoardSeasonSettlement_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_FogBoardSeasonSettlement_Res(message: S2C_FogBoardSeasonSettlement_Res, bb: ByteBuffer): void {
  // repeated ActivityRewardShowRes reward_info = 1;
  let array$reward_info = message["reward_info"];
  if (array$reward_info !== undefined) {
    for (let value of array$reward_info) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeActivityRewardShowRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_FogBoardSeasonSettlement_Res(binary: Uint8Array): S2C_FogBoardSeasonSettlement_Res {
  return _decodeS2C_FogBoardSeasonSettlement_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_FogBoardSeasonSettlement_Res(bb: ByteBuffer): S2C_FogBoardSeasonSettlement_Res {
  let message: S2C_FogBoardSeasonSettlement_Res = {} as S2C_FogBoardSeasonSettlement_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ActivityRewardShowRes reward_info = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["reward_info"] || (message["reward_info"] = []);
        values.push(_decodeActivityRewardShowRes(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_FogHandbookNew_Req {
  id?: number;
}

// oxfmt-ignore
export function encodeC2S_FogHandbookNew_Req(message: C2S_FogHandbookNew_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_FogHandbookNew_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_FogHandbookNew_Req(message: C2S_FogHandbookNew_Req, bb: ByteBuffer): void {
  // optional int32 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($id));
  }
}

// oxfmt-ignore
export function decodeC2S_FogHandbookNew_Req(binary: Uint8Array): C2S_FogHandbookNew_Req {
  return _decodeC2S_FogHandbookNew_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_FogHandbookNew_Req(bb: ByteBuffer): C2S_FogHandbookNew_Req {
  let message: C2S_FogHandbookNew_Req = {} as C2S_FogHandbookNew_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 id = 1;
      case 1: {
        message["id"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_FogHandbookNew_Res {
  show_items?: RewardData[];
  handbook?: FogHandbookInfoRes;
}

// oxfmt-ignore
export function encodeS2C_FogHandbookNew_Res(message: S2C_FogHandbookNew_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_FogHandbookNew_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_FogHandbookNew_Res(message: S2C_FogHandbookNew_Res, bb: ByteBuffer): void {
  // repeated RewardData show_items = 1;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional FogHandbookInfoRes handbook = 2;
  let $handbook = message["handbook"];
  if ($handbook !== undefined) {
    writeVarint32(bb, 18);
    let nested = popByteBuffer();
    _encodeFogHandbookInfoRes($handbook, nested);
    writeVarint32(bb, nested["limit"]);
    writeByteBuffer(bb, nested);
    pushByteBuffer(nested);
  }
}

// oxfmt-ignore
export function decodeS2C_FogHandbookNew_Res(binary: Uint8Array): S2C_FogHandbookNew_Res {
  return _decodeS2C_FogHandbookNew_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_FogHandbookNew_Res(bb: ByteBuffer): S2C_FogHandbookNew_Res {
  let message: S2C_FogHandbookNew_Res = {} as S2C_FogHandbookNew_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated RewardData show_items = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional FogHandbookInfoRes handbook = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        message["handbook"] = _decodeFogHandbookInfoRes(bb);
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_FogHandbookReward_Req {
  id?: number;
}

// oxfmt-ignore
export function encodeC2S_FogHandbookReward_Req(message: C2S_FogHandbookReward_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_FogHandbookReward_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_FogHandbookReward_Req(message: C2S_FogHandbookReward_Req, bb: ByteBuffer): void {
  // optional int32 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($id));
  }
}

// oxfmt-ignore
export function decodeC2S_FogHandbookReward_Req(binary: Uint8Array): C2S_FogHandbookReward_Req {
  return _decodeC2S_FogHandbookReward_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_FogHandbookReward_Req(bb: ByteBuffer): C2S_FogHandbookReward_Req {
  let message: C2S_FogHandbookReward_Req = {} as C2S_FogHandbookReward_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 id = 1;
      case 1: {
        message["id"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_FogHandbookReward_Res {
  show_items?: RewardData[];
  handbook?: FogHandbookInfoRes;
}

// oxfmt-ignore
export function encodeS2C_FogHandbookReward_Res(message: S2C_FogHandbookReward_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_FogHandbookReward_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_FogHandbookReward_Res(message: S2C_FogHandbookReward_Res, bb: ByteBuffer): void {
  // repeated RewardData show_items = 1;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional FogHandbookInfoRes handbook = 2;
  let $handbook = message["handbook"];
  if ($handbook !== undefined) {
    writeVarint32(bb, 18);
    let nested = popByteBuffer();
    _encodeFogHandbookInfoRes($handbook, nested);
    writeVarint32(bb, nested["limit"]);
    writeByteBuffer(bb, nested);
    pushByteBuffer(nested);
  }
}

// oxfmt-ignore
export function decodeS2C_FogHandbookReward_Res(binary: Uint8Array): S2C_FogHandbookReward_Res {
  return _decodeS2C_FogHandbookReward_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_FogHandbookReward_Res(bb: ByteBuffer): S2C_FogHandbookReward_Res {
  let message: S2C_FogHandbookReward_Res = {} as S2C_FogHandbookReward_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated RewardData show_items = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional FogHandbookInfoRes handbook = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        message["handbook"] = _decodeFogHandbookInfoRes(bb);
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_Drift_Notify {
  before_score?: Long;
  add_score?: Long;
  current_score?: Long;
  stage_id?: number;
  stage_score?: Long;
  items?: RewardData[];
  plan_id?: number;
  activity_id?: number;
  request_id?: string;
  end_tag?: number;
  display_stage_id?: number;
  display_score?: Long;
}

// oxfmt-ignore
export function encodeS2C_Drift_Notify(message: S2C_Drift_Notify): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_Drift_Notify(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_Drift_Notify(message: S2C_Drift_Notify, bb: ByteBuffer): void {
  // optional int64 before_score = 1;
  let $before_score = message["before_score"];
  if ($before_score !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $before_score);
  }

  // optional int64 add_score = 2;
  let $add_score = message["add_score"];
  if ($add_score !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $add_score);
  }

  // optional int64 current_score = 3;
  let $current_score = message["current_score"];
  if ($current_score !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $current_score);
  }

  // optional int32 stage_id = 4;
  let $stage_id = message["stage_id"];
  if ($stage_id !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, intToLong($stage_id));
  }

  // optional int64 stage_score = 5;
  let $stage_score = message["stage_score"];
  if ($stage_score !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $stage_score);
  }

  // repeated RewardData items = 6;
  let array$items = message["items"];
  if (array$items !== undefined) {
    for (let value of array$items) {
      writeVarint32(bb, 50);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int32 plan_id = 7;
  let $plan_id = message["plan_id"];
  if ($plan_id !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, intToLong($plan_id));
  }

  // optional int32 activity_id = 8;
  let $activity_id = message["activity_id"];
  if ($activity_id !== undefined) {
    writeVarint32(bb, 64);
    writeVarint64(bb, intToLong($activity_id));
  }

  // optional string request_id = 9;
  let $request_id = message["request_id"];
  if ($request_id !== undefined) {
    writeVarint32(bb, 74);
    writeString(bb, $request_id);
  }

  // optional int32 end_tag = 10;
  let $end_tag = message["end_tag"];
  if ($end_tag !== undefined) {
    writeVarint32(bb, 80);
    writeVarint64(bb, intToLong($end_tag));
  }

  // optional int32 display_stage_id = 11;
  let $display_stage_id = message["display_stage_id"];
  if ($display_stage_id !== undefined) {
    writeVarint32(bb, 88);
    writeVarint64(bb, intToLong($display_stage_id));
  }

  // optional int64 display_score = 12;
  let $display_score = message["display_score"];
  if ($display_score !== undefined) {
    writeVarint32(bb, 96);
    writeVarint64(bb, $display_score);
  }
}

// oxfmt-ignore
export function decodeS2C_Drift_Notify(binary: Uint8Array): S2C_Drift_Notify {
  return _decodeS2C_Drift_Notify(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_Drift_Notify(bb: ByteBuffer): S2C_Drift_Notify {
  let message: S2C_Drift_Notify = {} as S2C_Drift_Notify;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int64 before_score = 1;
      case 1: {
        message["before_score"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 add_score = 2;
      case 2: {
        message["add_score"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 current_score = 3;
      case 3: {
        message["current_score"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int32 stage_id = 4;
      case 4: {
        message["stage_id"] = readVarint32(bb);
        break;
      }

      // optional int64 stage_score = 5;
      case 5: {
        message["stage_score"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated RewardData items = 6;
      case 6: {
        let limit = pushTemporaryLength(bb);
        let values = message["items"] || (message["items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int32 plan_id = 7;
      case 7: {
        message["plan_id"] = readVarint32(bb);
        break;
      }

      // optional int32 activity_id = 8;
      case 8: {
        message["activity_id"] = readVarint32(bb);
        break;
      }

      // optional string request_id = 9;
      case 9: {
        message["request_id"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional int32 end_tag = 10;
      case 10: {
        message["end_tag"] = readVarint32(bb);
        break;
      }

      // optional int32 display_stage_id = 11;
      case 11: {
        message["display_stage_id"] = readVarint32(bb);
        break;
      }

      // optional int64 display_score = 12;
      case 12: {
        message["display_score"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_DriftInfo_Req {
}

// oxfmt-ignore
export function encodeC2S_DriftInfo_Req(message: C2S_DriftInfo_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_DriftInfo_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_DriftInfo_Req(_message: C2S_DriftInfo_Req, _bb: ByteBuffer): void {}

// oxfmt-ignore
export function decodeC2S_DriftInfo_Req(binary: Uint8Array): C2S_DriftInfo_Req {
  return _decodeC2S_DriftInfo_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_DriftInfo_Req(bb: ByteBuffer): C2S_DriftInfo_Req {
  let message: C2S_DriftInfo_Req = {} as C2S_DriftInfo_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_DriftInfo_Res {
  activity_id?: number;
  plan_id?: number;
  end_time?: Long;
  current_score?: Long;
  reward_step?: number;
  stage_id?: number;
  stage_score?: Long;
  stages?: DriftStageConfig[];
  display_stage_id?: number;
  display_score?: Long;
}

// oxfmt-ignore
export function encodeS2C_DriftInfo_Res(message: S2C_DriftInfo_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_DriftInfo_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_DriftInfo_Res(message: S2C_DriftInfo_Res, bb: ByteBuffer): void {
  // optional int32 activity_id = 1;
  let $activity_id = message["activity_id"];
  if ($activity_id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($activity_id));
  }

  // optional int32 plan_id = 2;
  let $plan_id = message["plan_id"];
  if ($plan_id !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($plan_id));
  }

  // optional int64 end_time = 3;
  let $end_time = message["end_time"];
  if ($end_time !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $end_time);
  }

  // optional int64 current_score = 4;
  let $current_score = message["current_score"];
  if ($current_score !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, $current_score);
  }

  // optional int32 reward_step = 5;
  let $reward_step = message["reward_step"];
  if ($reward_step !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, intToLong($reward_step));
  }

  // optional int32 stage_id = 6;
  let $stage_id = message["stage_id"];
  if ($stage_id !== undefined) {
    writeVarint32(bb, 48);
    writeVarint64(bb, intToLong($stage_id));
  }

  // optional int64 stage_score = 7;
  let $stage_score = message["stage_score"];
  if ($stage_score !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, $stage_score);
  }

  // repeated DriftStageConfig stages = 8;
  let array$stages = message["stages"];
  if (array$stages !== undefined) {
    for (let value of array$stages) {
      writeVarint32(bb, 66);
      let nested = popByteBuffer();
      _encodeDriftStageConfig(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int32 display_stage_id = 9;
  let $display_stage_id = message["display_stage_id"];
  if ($display_stage_id !== undefined) {
    writeVarint32(bb, 72);
    writeVarint64(bb, intToLong($display_stage_id));
  }

  // optional int64 display_score = 10;
  let $display_score = message["display_score"];
  if ($display_score !== undefined) {
    writeVarint32(bb, 80);
    writeVarint64(bb, $display_score);
  }
}

// oxfmt-ignore
export function decodeS2C_DriftInfo_Res(binary: Uint8Array): S2C_DriftInfo_Res {
  return _decodeS2C_DriftInfo_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_DriftInfo_Res(bb: ByteBuffer): S2C_DriftInfo_Res {
  let message: S2C_DriftInfo_Res = {} as S2C_DriftInfo_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 activity_id = 1;
      case 1: {
        message["activity_id"] = readVarint32(bb);
        break;
      }

      // optional int32 plan_id = 2;
      case 2: {
        message["plan_id"] = readVarint32(bb);
        break;
      }

      // optional int64 end_time = 3;
      case 3: {
        message["end_time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int64 current_score = 4;
      case 4: {
        message["current_score"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int32 reward_step = 5;
      case 5: {
        message["reward_step"] = readVarint32(bb);
        break;
      }

      // optional int32 stage_id = 6;
      case 6: {
        message["stage_id"] = readVarint32(bb);
        break;
      }

      // optional int64 stage_score = 7;
      case 7: {
        message["stage_score"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated DriftStageConfig stages = 8;
      case 8: {
        let limit = pushTemporaryLength(bb);
        let values = message["stages"] || (message["stages"] = []);
        values.push(_decodeDriftStageConfig(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int32 display_stage_id = 9;
      case 9: {
        message["display_stage_id"] = readVarint32(bb);
        break;
      }

      // optional int64 display_score = 10;
      case 10: {
        message["display_score"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_DriftDisplay_Req {
  display_stage_id?: number;
  display_score?: Long;
}

// oxfmt-ignore
export function encodeC2S_DriftDisplay_Req(message: C2S_DriftDisplay_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_DriftDisplay_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_DriftDisplay_Req(message: C2S_DriftDisplay_Req, bb: ByteBuffer): void {
  // optional int32 display_stage_id = 1;
  let $display_stage_id = message["display_stage_id"];
  if ($display_stage_id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($display_stage_id));
  }

  // optional int64 display_score = 2;
  let $display_score = message["display_score"];
  if ($display_score !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $display_score);
  }
}

// oxfmt-ignore
export function decodeC2S_DriftDisplay_Req(binary: Uint8Array): C2S_DriftDisplay_Req {
  return _decodeC2S_DriftDisplay_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_DriftDisplay_Req(bb: ByteBuffer): C2S_DriftDisplay_Req {
  let message: C2S_DriftDisplay_Req = {} as C2S_DriftDisplay_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 display_stage_id = 1;
      case 1: {
        message["display_stage_id"] = readVarint32(bb);
        break;
      }

      // optional int64 display_score = 2;
      case 2: {
        message["display_score"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_DriftDisplay_Res {
  display_stage_id?: number;
  display_score?: Long;
}

// oxfmt-ignore
export function encodeS2C_DriftDisplay_Res(message: S2C_DriftDisplay_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_DriftDisplay_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_DriftDisplay_Res(message: S2C_DriftDisplay_Res, bb: ByteBuffer): void {
  // optional int32 display_stage_id = 1;
  let $display_stage_id = message["display_stage_id"];
  if ($display_stage_id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($display_stage_id));
  }

  // optional int64 display_score = 2;
  let $display_score = message["display_score"];
  if ($display_score !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $display_score);
  }
}

// oxfmt-ignore
export function decodeS2C_DriftDisplay_Res(binary: Uint8Array): S2C_DriftDisplay_Res {
  return _decodeS2C_DriftDisplay_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_DriftDisplay_Res(bb: ByteBuffer): S2C_DriftDisplay_Res {
  let message: S2C_DriftDisplay_Res = {} as S2C_DriftDisplay_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 display_stage_id = 1;
      case 1: {
        message["display_stage_id"] = readVarint32(bb);
        break;
      }

      // optional int64 display_score = 2;
      case 2: {
        message["display_score"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface DriftStageConfig {
  stage_id?: number;
  score?: Long;
  items?: RewardData[];
}

// oxfmt-ignore
export function encodeDriftStageConfig(message: DriftStageConfig): Uint8Array {
  let bb = popByteBuffer();
  _encodeDriftStageConfig(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeDriftStageConfig(message: DriftStageConfig, bb: ByteBuffer): void {
  // optional int32 stage_id = 1;
  let $stage_id = message["stage_id"];
  if ($stage_id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($stage_id));
  }

  // optional int64 score = 2;
  let $score = message["score"];
  if ($score !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $score);
  }

  // repeated RewardData items = 3;
  let array$items = message["items"];
  if (array$items !== undefined) {
    for (let value of array$items) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeDriftStageConfig(binary: Uint8Array): DriftStageConfig {
  return _decodeDriftStageConfig(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeDriftStageConfig(bb: ByteBuffer): DriftStageConfig {
  let message: DriftStageConfig = {} as DriftStageConfig;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 stage_id = 1;
      case 1: {
        message["stage_id"] = readVarint32(bb);
        break;
      }

      // optional int64 score = 2;
      case 2: {
        message["score"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated RewardData items = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["items"] || (message["items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface GiftStackConfigShowRes {
  id?: Long;
  extra_reward?: ItemInfo[];
}

// oxfmt-ignore
export function encodeGiftStackConfigShowRes(message: GiftStackConfigShowRes): Uint8Array {
  let bb = popByteBuffer();
  _encodeGiftStackConfigShowRes(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeGiftStackConfigShowRes(message: GiftStackConfigShowRes, bb: ByteBuffer): void {
  // optional uint64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // repeated ItemInfo extra_reward = 2;
  let array$extra_reward = message["extra_reward"];
  if (array$extra_reward !== undefined) {
    for (let value of array$extra_reward) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeItemInfo(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeGiftStackConfigShowRes(binary: Uint8Array): GiftStackConfigShowRes {
  return _decodeGiftStackConfigShowRes(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeGiftStackConfigShowRes(bb: ByteBuffer): GiftStackConfigShowRes {
  let message: GiftStackConfigShowRes = {} as GiftStackConfigShowRes;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // repeated ItemInfo extra_reward = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["extra_reward"] || (message["extra_reward"] = []);
        values.push(_decodeItemInfo(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_ShopBuyToBoard_Req {
  id?: Long;
  num?: Long;
  guid?: Long;
}

// oxfmt-ignore
export function encodeC2S_ShopBuyToBoard_Req(message: C2S_ShopBuyToBoard_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_ShopBuyToBoard_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_ShopBuyToBoard_Req(message: C2S_ShopBuyToBoard_Req, bb: ByteBuffer): void {
  // optional uint64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }

  // optional uint64 num = 2;
  let $num = message["num"];
  if ($num !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $num);
  }

  // optional uint64 guid = 3;
  let $guid = message["guid"];
  if ($guid !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $guid);
  }
}

// oxfmt-ignore
export function decodeC2S_ShopBuyToBoard_Req(binary: Uint8Array): C2S_ShopBuyToBoard_Req {
  return _decodeC2S_ShopBuyToBoard_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_ShopBuyToBoard_Req(bb: ByteBuffer): C2S_ShopBuyToBoard_Req {
  let message: C2S_ShopBuyToBoard_Req = {} as C2S_ShopBuyToBoard_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 num = 2;
      case 2: {
        message["num"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 guid = 3;
      case 3: {
        message["guid"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface ShopDataRes {
  shop_id?: number;
  count?: number;
  end_time?: Long;
  price?: RewardData[];
  show_reward?: RewardData[];
}

// oxfmt-ignore
export function encodeShopDataRes(message: ShopDataRes): Uint8Array {
  let bb = popByteBuffer();
  _encodeShopDataRes(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeShopDataRes(message: ShopDataRes, bb: ByteBuffer): void {
  // optional int32 shop_id = 1;
  let $shop_id = message["shop_id"];
  if ($shop_id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($shop_id));
  }

  // optional int32 count = 2;
  let $count = message["count"];
  if ($count !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($count));
  }

  // optional int64 end_time = 3;
  let $end_time = message["end_time"];
  if ($end_time !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, $end_time);
  }

  // repeated RewardData price = 4;
  let array$price = message["price"];
  if (array$price !== undefined) {
    for (let value of array$price) {
      writeVarint32(bb, 34);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated RewardData show_reward = 5;
  let array$show_reward = message["show_reward"];
  if (array$show_reward !== undefined) {
    for (let value of array$show_reward) {
      writeVarint32(bb, 42);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeShopDataRes(binary: Uint8Array): ShopDataRes {
  return _decodeShopDataRes(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeShopDataRes(bb: ByteBuffer): ShopDataRes {
  let message: ShopDataRes = {} as ShopDataRes;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 shop_id = 1;
      case 1: {
        message["shop_id"] = readVarint32(bb);
        break;
      }

      // optional int32 count = 2;
      case 2: {
        message["count"] = readVarint32(bb);
        break;
      }

      // optional int64 end_time = 3;
      case 3: {
        message["end_time"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated RewardData price = 4;
      case 4: {
        let limit = pushTemporaryLength(bb);
        let values = message["price"] || (message["price"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated RewardData show_reward = 5;
      case 5: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_reward"] || (message["show_reward"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_ShopBuyToBoard_Res {
  id?: number;
  count?: number;
  show?: RewardData[];
  ad?: number;
  guide?: number;
  shop?: ShopDataRes[];
  set_shop?: ShopDataRes[];
  maps?: ChessBaseData[];
}

// oxfmt-ignore
export function encodeS2C_ShopBuyToBoard_Res(message: S2C_ShopBuyToBoard_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_ShopBuyToBoard_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_ShopBuyToBoard_Res(message: S2C_ShopBuyToBoard_Res, bb: ByteBuffer): void {
  // optional int32 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($id));
  }

  // optional int32 count = 2;
  let $count = message["count"];
  if ($count !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($count));
  }

  // repeated RewardData show = 3;
  let array$show = message["show"];
  if (array$show !== undefined) {
    for (let value of array$show) {
      writeVarint32(bb, 26);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int32 ad = 4;
  let $ad = message["ad"];
  if ($ad !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, intToLong($ad));
  }

  // optional int32 guide = 5;
  let $guide = message["guide"];
  if ($guide !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, intToLong($guide));
  }

  // repeated ShopDataRes shop = 6;
  let array$shop = message["shop"];
  if (array$shop !== undefined) {
    for (let value of array$shop) {
      writeVarint32(bb, 50);
      let nested = popByteBuffer();
      _encodeShopDataRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated ShopDataRes set_shop = 7;
  let array$set_shop = message["set_shop"];
  if (array$set_shop !== undefined) {
    for (let value of array$set_shop) {
      writeVarint32(bb, 58);
      let nested = popByteBuffer();
      _encodeShopDataRes(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated ChessBaseData maps = 8;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 66);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_ShopBuyToBoard_Res(binary: Uint8Array): S2C_ShopBuyToBoard_Res {
  return _decodeS2C_ShopBuyToBoard_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_ShopBuyToBoard_Res(bb: ByteBuffer): S2C_ShopBuyToBoard_Res {
  let message: S2C_ShopBuyToBoard_Res = {} as S2C_ShopBuyToBoard_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 id = 1;
      case 1: {
        message["id"] = readVarint32(bb);
        break;
      }

      // optional int32 count = 2;
      case 2: {
        message["count"] = readVarint32(bb);
        break;
      }

      // repeated RewardData show = 3;
      case 3: {
        let limit = pushTemporaryLength(bb);
        let values = message["show"] || (message["show"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int32 ad = 4;
      case 4: {
        message["ad"] = readVarint32(bb);
        break;
      }

      // optional int32 guide = 5;
      case 5: {
        message["guide"] = readVarint32(bb);
        break;
      }

      // repeated ShopDataRes shop = 6;
      case 6: {
        let limit = pushTemporaryLength(bb);
        let values = message["shop"] || (message["shop"] = []);
        values.push(_decodeShopDataRes(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated ShopDataRes set_shop = 7;
      case 7: {
        let limit = pushTemporaryLength(bb);
        let values = message["set_shop"] || (message["set_shop"] = []);
        values.push(_decodeShopDataRes(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated ChessBaseData maps = 8;
      case 8: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_CakeInfo_Req {
}

// oxfmt-ignore
export function encodeC2S_CakeInfo_Req(message: C2S_CakeInfo_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_CakeInfo_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_CakeInfo_Req(_message: C2S_CakeInfo_Req, _bb: ByteBuffer): void {}

// oxfmt-ignore
export function decodeC2S_CakeInfo_Req(binary: Uint8Array): C2S_CakeInfo_Req {
  return _decodeC2S_CakeInfo_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_CakeInfo_Req(bb: ByteBuffer): C2S_CakeInfo_Req {
  let message: C2S_CakeInfo_Req = {} as C2S_CakeInfo_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_CakeInfo_Res {
  medals?: number;
  round?: number;
  win?: number;
  mvp?: number;
  players?: CakePlayerInfo[];
  rewards?: CakeRewardInfo[];
  match_id?: string;
  match_state?: number;
  target_score?: Long;
  display_players?: CakeDisplayPlayer[];
  result?: S2C_CakeResult_Notify;
}

// oxfmt-ignore
export function encodeS2C_CakeInfo_Res(message: S2C_CakeInfo_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_CakeInfo_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_CakeInfo_Res(message: S2C_CakeInfo_Res, bb: ByteBuffer): void {
  // optional int32 medals = 1;
  let $medals = message["medals"];
  if ($medals !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($medals));
  }

  // optional int32 round = 2;
  let $round = message["round"];
  if ($round !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($round));
  }

  // optional int32 win = 3;
  let $win = message["win"];
  if ($win !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, intToLong($win));
  }

  // optional int32 mvp = 4;
  let $mvp = message["mvp"];
  if ($mvp !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, intToLong($mvp));
  }

  // repeated CakePlayerInfo players = 5;
  let array$players = message["players"];
  if (array$players !== undefined) {
    for (let value of array$players) {
      writeVarint32(bb, 42);
      let nested = popByteBuffer();
      _encodeCakePlayerInfo(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated CakeRewardInfo rewards = 6;
  let array$rewards = message["rewards"];
  if (array$rewards !== undefined) {
    for (let value of array$rewards) {
      writeVarint32(bb, 50);
      let nested = popByteBuffer();
      _encodeCakeRewardInfo(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional string match_id = 7;
  let $match_id = message["match_id"];
  if ($match_id !== undefined) {
    writeVarint32(bb, 58);
    writeString(bb, $match_id);
  }

  // optional int32 match_state = 8;
  let $match_state = message["match_state"];
  if ($match_state !== undefined) {
    writeVarint32(bb, 64);
    writeVarint64(bb, intToLong($match_state));
  }

  // optional int64 target_score = 9;
  let $target_score = message["target_score"];
  if ($target_score !== undefined) {
    writeVarint32(bb, 72);
    writeVarint64(bb, $target_score);
  }

  // repeated CakeDisplayPlayer display_players = 10;
  let array$display_players = message["display_players"];
  if (array$display_players !== undefined) {
    for (let value of array$display_players) {
      writeVarint32(bb, 82);
      let nested = popByteBuffer();
      _encodeCakeDisplayPlayer(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional S2C_CakeResult_Notify result = 11;
  let $result = message["result"];
  if ($result !== undefined) {
    writeVarint32(bb, 90);
    let nested = popByteBuffer();
    _encodeS2C_CakeResult_Notify($result, nested);
    writeVarint32(bb, nested["limit"]);
    writeByteBuffer(bb, nested);
    pushByteBuffer(nested);
  }
}

// oxfmt-ignore
export function decodeS2C_CakeInfo_Res(binary: Uint8Array): S2C_CakeInfo_Res {
  return _decodeS2C_CakeInfo_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_CakeInfo_Res(bb: ByteBuffer): S2C_CakeInfo_Res {
  let message: S2C_CakeInfo_Res = {} as S2C_CakeInfo_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 medals = 1;
      case 1: {
        message["medals"] = readVarint32(bb);
        break;
      }

      // optional int32 round = 2;
      case 2: {
        message["round"] = readVarint32(bb);
        break;
      }

      // optional int32 win = 3;
      case 3: {
        message["win"] = readVarint32(bb);
        break;
      }

      // optional int32 mvp = 4;
      case 4: {
        message["mvp"] = readVarint32(bb);
        break;
      }

      // repeated CakePlayerInfo players = 5;
      case 5: {
        let limit = pushTemporaryLength(bb);
        let values = message["players"] || (message["players"] = []);
        values.push(_decodeCakePlayerInfo(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated CakeRewardInfo rewards = 6;
      case 6: {
        let limit = pushTemporaryLength(bb);
        let values = message["rewards"] || (message["rewards"] = []);
        values.push(_decodeCakeRewardInfo(bb));
        bb["limit"] = limit;
        break;
      }

      // optional string match_id = 7;
      case 7: {
        message["match_id"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional int32 match_state = 8;
      case 8: {
        message["match_state"] = readVarint32(bb);
        break;
      }

      // optional int64 target_score = 9;
      case 9: {
        message["target_score"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // repeated CakeDisplayPlayer display_players = 10;
      case 10: {
        let limit = pushTemporaryLength(bb);
        let values = message["display_players"] || (message["display_players"] = []);
        values.push(_decodeCakeDisplayPlayer(bb));
        bb["limit"] = limit;
        break;
      }

      // optional S2C_CakeResult_Notify result = 11;
      case 11: {
        let limit = pushTemporaryLength(bb);
        message["result"] = _decodeS2C_CakeResult_Notify(bb);
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_CakeMatch_Req {
  match_kind?: number;
}

// oxfmt-ignore
export function encodeC2S_CakeMatch_Req(message: C2S_CakeMatch_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_CakeMatch_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_CakeMatch_Req(message: C2S_CakeMatch_Req, bb: ByteBuffer): void {
  // optional int32 match_kind = 1;
  let $match_kind = message["match_kind"];
  if ($match_kind !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($match_kind));
  }
}

// oxfmt-ignore
export function decodeC2S_CakeMatch_Req(binary: Uint8Array): C2S_CakeMatch_Req {
  return _decodeC2S_CakeMatch_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_CakeMatch_Req(bb: ByteBuffer): C2S_CakeMatch_Req {
  let message: C2S_CakeMatch_Req = {} as C2S_CakeMatch_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 match_kind = 1;
      case 1: {
        message["match_kind"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_CakeMatch_Res {
  match_kind?: number;
  players?: CakePlayerInfo[];
  match_state?: number;
}

// oxfmt-ignore
export function encodeS2C_CakeMatch_Res(message: S2C_CakeMatch_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_CakeMatch_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_CakeMatch_Res(message: S2C_CakeMatch_Res, bb: ByteBuffer): void {
  // optional int32 match_kind = 1;
  let $match_kind = message["match_kind"];
  if ($match_kind !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($match_kind));
  }

  // repeated CakePlayerInfo players = 2;
  let array$players = message["players"];
  if (array$players !== undefined) {
    for (let value of array$players) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeCakePlayerInfo(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int32 match_state = 3;
  let $match_state = message["match_state"];
  if ($match_state !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, intToLong($match_state));
  }
}

// oxfmt-ignore
export function decodeS2C_CakeMatch_Res(binary: Uint8Array): S2C_CakeMatch_Res {
  return _decodeS2C_CakeMatch_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_CakeMatch_Res(bb: ByteBuffer): S2C_CakeMatch_Res {
  let message: S2C_CakeMatch_Res = {} as S2C_CakeMatch_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 match_kind = 1;
      case 1: {
        message["match_kind"] = readVarint32(bb);
        break;
      }

      // repeated CakePlayerInfo players = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["players"] || (message["players"] = []);
        values.push(_decodeCakePlayerInfo(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int32 match_state = 3;
      case 3: {
        message["match_state"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_CakeStart_Req {
}

// oxfmt-ignore
export function encodeC2S_CakeStart_Req(message: C2S_CakeStart_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_CakeStart_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_CakeStart_Req(_message: C2S_CakeStart_Req, _bb: ByteBuffer): void {}

// oxfmt-ignore
export function decodeC2S_CakeStart_Req(binary: Uint8Array): C2S_CakeStart_Req {
  return _decodeC2S_CakeStart_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_CakeStart_Req(bb: ByteBuffer): C2S_CakeStart_Req {
  let message: C2S_CakeStart_Req = {} as C2S_CakeStart_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_CakeStart_Res {
  match_id?: string;
}

// oxfmt-ignore
export function encodeS2C_CakeStart_Res(message: S2C_CakeStart_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_CakeStart_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_CakeStart_Res(message: S2C_CakeStart_Res, bb: ByteBuffer): void {
  // optional string match_id = 1;
  let $match_id = message["match_id"];
  if ($match_id !== undefined) {
    writeVarint32(bb, 10);
    writeString(bb, $match_id);
  }
}

// oxfmt-ignore
export function decodeS2C_CakeStart_Res(binary: Uint8Array): S2C_CakeStart_Res {
  return _decodeS2C_CakeStart_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_CakeStart_Res(bb: ByteBuffer): S2C_CakeStart_Res {
  let message: S2C_CakeStart_Res = {} as S2C_CakeStart_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional string match_id = 1;
      case 1: {
        message["match_id"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface CakePlayerInfo {
  id?: number;
  player_kind?: number;
  team_id?: number;
  avatar?: string;
  score?: Long;
}

// oxfmt-ignore
export function encodeCakePlayerInfo(message: CakePlayerInfo): Uint8Array {
  let bb = popByteBuffer();
  _encodeCakePlayerInfo(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeCakePlayerInfo(message: CakePlayerInfo, bb: ByteBuffer): void {
  // optional int32 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($id));
  }

  // optional int32 player_kind = 2;
  let $player_kind = message["player_kind"];
  if ($player_kind !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($player_kind));
  }

  // optional int32 team_id = 3;
  let $team_id = message["team_id"];
  if ($team_id !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, intToLong($team_id));
  }

  // optional string avatar = 4;
  let $avatar = message["avatar"];
  if ($avatar !== undefined) {
    writeVarint32(bb, 34);
    writeString(bb, $avatar);
  }

  // optional int64 score = 5;
  let $score = message["score"];
  if ($score !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, $score);
  }
}

// oxfmt-ignore
export function decodeCakePlayerInfo(binary: Uint8Array): CakePlayerInfo {
  return _decodeCakePlayerInfo(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeCakePlayerInfo(bb: ByteBuffer): CakePlayerInfo {
  let message: CakePlayerInfo = {} as CakePlayerInfo;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 id = 1;
      case 1: {
        message["id"] = readVarint32(bb);
        break;
      }

      // optional int32 player_kind = 2;
      case 2: {
        message["player_kind"] = readVarint32(bb);
        break;
      }

      // optional int32 team_id = 3;
      case 3: {
        message["team_id"] = readVarint32(bb);
        break;
      }

      // optional string avatar = 4;
      case 4: {
        message["avatar"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional int64 score = 5;
      case 5: {
        message["score"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_CakeProgress_Notify {
  match_id?: string;
  players?: CakePlayerInfo[];
}

// oxfmt-ignore
export function encodeS2C_CakeProgress_Notify(message: S2C_CakeProgress_Notify): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_CakeProgress_Notify(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_CakeProgress_Notify(message: S2C_CakeProgress_Notify, bb: ByteBuffer): void {
  // optional string match_id = 1;
  let $match_id = message["match_id"];
  if ($match_id !== undefined) {
    writeVarint32(bb, 10);
    writeString(bb, $match_id);
  }

  // repeated CakePlayerInfo players = 2;
  let array$players = message["players"];
  if (array$players !== undefined) {
    for (let value of array$players) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeCakePlayerInfo(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_CakeProgress_Notify(binary: Uint8Array): S2C_CakeProgress_Notify {
  return _decodeS2C_CakeProgress_Notify(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_CakeProgress_Notify(bb: ByteBuffer): S2C_CakeProgress_Notify {
  let message: S2C_CakeProgress_Notify = {} as S2C_CakeProgress_Notify;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional string match_id = 1;
      case 1: {
        message["match_id"] = readString(bb, readVarint32(bb));
        break;
      }

      // repeated CakePlayerInfo players = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["players"] || (message["players"] = []);
        values.push(_decodeCakePlayerInfo(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_CakeResult_Notify {
  match_id?: string;
  round?: number;
  next_round?: number;
  winner?: number;
  mvp_id?: number;
  players?: CakePlayerInfo[];
  medals_add?: number;
  medals?: number;
  rewards?: CakeRewardInfo[];
  show_items?: RewardData[];
  target_score?: Long;
  end_tag?: number;
  win_medals_add?: number;
  mvp_medals_add?: number;
}

// oxfmt-ignore
export function encodeS2C_CakeResult_Notify(message: S2C_CakeResult_Notify): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_CakeResult_Notify(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_CakeResult_Notify(message: S2C_CakeResult_Notify, bb: ByteBuffer): void {
  // optional string match_id = 1;
  let $match_id = message["match_id"];
  if ($match_id !== undefined) {
    writeVarint32(bb, 10);
    writeString(bb, $match_id);
  }

  // optional int32 round = 2;
  let $round = message["round"];
  if ($round !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($round));
  }

  // optional int32 next_round = 3;
  let $next_round = message["next_round"];
  if ($next_round !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, intToLong($next_round));
  }

  // optional int32 winner = 4;
  let $winner = message["winner"];
  if ($winner !== undefined) {
    writeVarint32(bb, 32);
    writeVarint64(bb, intToLong($winner));
  }

  // optional int32 mvp_id = 5;
  let $mvp_id = message["mvp_id"];
  if ($mvp_id !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, intToLong($mvp_id));
  }

  // repeated CakePlayerInfo players = 6;
  let array$players = message["players"];
  if (array$players !== undefined) {
    for (let value of array$players) {
      writeVarint32(bb, 50);
      let nested = popByteBuffer();
      _encodeCakePlayerInfo(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int32 medals_add = 7;
  let $medals_add = message["medals_add"];
  if ($medals_add !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, intToLong($medals_add));
  }

  // optional int32 medals = 8;
  let $medals = message["medals"];
  if ($medals !== undefined) {
    writeVarint32(bb, 64);
    writeVarint64(bb, intToLong($medals));
  }

  // repeated CakeRewardInfo rewards = 9;
  let array$rewards = message["rewards"];
  if (array$rewards !== undefined) {
    for (let value of array$rewards) {
      writeVarint32(bb, 74);
      let nested = popByteBuffer();
      _encodeCakeRewardInfo(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated RewardData show_items = 10;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 82);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int64 target_score = 11;
  let $target_score = message["target_score"];
  if ($target_score !== undefined) {
    writeVarint32(bb, 88);
    writeVarint64(bb, $target_score);
  }

  // optional int32 end_tag = 12;
  let $end_tag = message["end_tag"];
  if ($end_tag !== undefined) {
    writeVarint32(bb, 96);
    writeVarint64(bb, intToLong($end_tag));
  }

  // optional int32 win_medals_add = 13;
  let $win_medals_add = message["win_medals_add"];
  if ($win_medals_add !== undefined) {
    writeVarint32(bb, 104);
    writeVarint64(bb, intToLong($win_medals_add));
  }

  // optional int32 mvp_medals_add = 14;
  let $mvp_medals_add = message["mvp_medals_add"];
  if ($mvp_medals_add !== undefined) {
    writeVarint32(bb, 112);
    writeVarint64(bb, intToLong($mvp_medals_add));
  }
}

// oxfmt-ignore
export function decodeS2C_CakeResult_Notify(binary: Uint8Array): S2C_CakeResult_Notify {
  return _decodeS2C_CakeResult_Notify(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_CakeResult_Notify(bb: ByteBuffer): S2C_CakeResult_Notify {
  let message: S2C_CakeResult_Notify = {} as S2C_CakeResult_Notify;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional string match_id = 1;
      case 1: {
        message["match_id"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional int32 round = 2;
      case 2: {
        message["round"] = readVarint32(bb);
        break;
      }

      // optional int32 next_round = 3;
      case 3: {
        message["next_round"] = readVarint32(bb);
        break;
      }

      // optional int32 winner = 4;
      case 4: {
        message["winner"] = readVarint32(bb);
        break;
      }

      // optional int32 mvp_id = 5;
      case 5: {
        message["mvp_id"] = readVarint32(bb);
        break;
      }

      // repeated CakePlayerInfo players = 6;
      case 6: {
        let limit = pushTemporaryLength(bb);
        let values = message["players"] || (message["players"] = []);
        values.push(_decodeCakePlayerInfo(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int32 medals_add = 7;
      case 7: {
        message["medals_add"] = readVarint32(bb);
        break;
      }

      // optional int32 medals = 8;
      case 8: {
        message["medals"] = readVarint32(bb);
        break;
      }

      // repeated CakeRewardInfo rewards = 9;
      case 9: {
        let limit = pushTemporaryLength(bb);
        let values = message["rewards"] || (message["rewards"] = []);
        values.push(_decodeCakeRewardInfo(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated RewardData show_items = 10;
      case 10: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int64 target_score = 11;
      case 11: {
        message["target_score"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      // optional int32 end_tag = 12;
      case 12: {
        message["end_tag"] = readVarint32(bb);
        break;
      }

      // optional int32 win_medals_add = 13;
      case 13: {
        message["win_medals_add"] = readVarint32(bb);
        break;
      }

      // optional int32 mvp_medals_add = 14;
      case 14: {
        message["mvp_medals_add"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_CakeResultConfirm_Req {
  match_id?: string;
}

// oxfmt-ignore
export function encodeC2S_CakeResultConfirm_Req(message: C2S_CakeResultConfirm_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_CakeResultConfirm_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_CakeResultConfirm_Req(message: C2S_CakeResultConfirm_Req, bb: ByteBuffer): void {
  // optional string match_id = 1;
  let $match_id = message["match_id"];
  if ($match_id !== undefined) {
    writeVarint32(bb, 10);
    writeString(bb, $match_id);
  }
}

// oxfmt-ignore
export function decodeC2S_CakeResultConfirm_Req(binary: Uint8Array): C2S_CakeResultConfirm_Req {
  return _decodeC2S_CakeResultConfirm_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_CakeResultConfirm_Req(bb: ByteBuffer): C2S_CakeResultConfirm_Req {
  let message: C2S_CakeResultConfirm_Req = {} as C2S_CakeResultConfirm_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional string match_id = 1;
      case 1: {
        message["match_id"] = readString(bb, readVarint32(bb));
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_CakeResultConfirm_Res {
  match_id?: string;
  match_state?: number;
}

// oxfmt-ignore
export function encodeS2C_CakeResultConfirm_Res(message: S2C_CakeResultConfirm_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_CakeResultConfirm_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_CakeResultConfirm_Res(message: S2C_CakeResultConfirm_Res, bb: ByteBuffer): void {
  // optional string match_id = 1;
  let $match_id = message["match_id"];
  if ($match_id !== undefined) {
    writeVarint32(bb, 10);
    writeString(bb, $match_id);
  }

  // optional int32 match_state = 2;
  let $match_state = message["match_state"];
  if ($match_state !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($match_state));
  }
}

// oxfmt-ignore
export function decodeS2C_CakeResultConfirm_Res(binary: Uint8Array): S2C_CakeResultConfirm_Res {
  return _decodeS2C_CakeResultConfirm_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_CakeResultConfirm_Res(bb: ByteBuffer): S2C_CakeResultConfirm_Res {
  let message: S2C_CakeResultConfirm_Res = {} as S2C_CakeResultConfirm_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional string match_id = 1;
      case 1: {
        message["match_id"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional int32 match_state = 2;
      case 2: {
        message["match_state"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface CakeDisplayPlayer {
  id?: number;
  score?: Long;
}

// oxfmt-ignore
export function encodeCakeDisplayPlayer(message: CakeDisplayPlayer): Uint8Array {
  let bb = popByteBuffer();
  _encodeCakeDisplayPlayer(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeCakeDisplayPlayer(message: CakeDisplayPlayer, bb: ByteBuffer): void {
  // optional int32 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($id));
  }

  // optional int64 score = 2;
  let $score = message["score"];
  if ($score !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $score);
  }
}

// oxfmt-ignore
export function decodeCakeDisplayPlayer(binary: Uint8Array): CakeDisplayPlayer {
  return _decodeCakeDisplayPlayer(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeCakeDisplayPlayer(bb: ByteBuffer): CakeDisplayPlayer {
  let message: CakeDisplayPlayer = {} as CakeDisplayPlayer;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 id = 1;
      case 1: {
        message["id"] = readVarint32(bb);
        break;
      }

      // optional int64 score = 2;
      case 2: {
        message["score"] = readVarint64(bb, /* unsigned */ false);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_CakeDisplay_Req {
  match_id?: string;
  display_players?: CakeDisplayPlayer[];
}

// oxfmt-ignore
export function encodeC2S_CakeDisplay_Req(message: C2S_CakeDisplay_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_CakeDisplay_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_CakeDisplay_Req(message: C2S_CakeDisplay_Req, bb: ByteBuffer): void {
  // optional string match_id = 1;
  let $match_id = message["match_id"];
  if ($match_id !== undefined) {
    writeVarint32(bb, 10);
    writeString(bb, $match_id);
  }

  // repeated CakeDisplayPlayer display_players = 2;
  let array$display_players = message["display_players"];
  if (array$display_players !== undefined) {
    for (let value of array$display_players) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeCakeDisplayPlayer(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeC2S_CakeDisplay_Req(binary: Uint8Array): C2S_CakeDisplay_Req {
  return _decodeC2S_CakeDisplay_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_CakeDisplay_Req(bb: ByteBuffer): C2S_CakeDisplay_Req {
  let message: C2S_CakeDisplay_Req = {} as C2S_CakeDisplay_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional string match_id = 1;
      case 1: {
        message["match_id"] = readString(bb, readVarint32(bb));
        break;
      }

      // repeated CakeDisplayPlayer display_players = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["display_players"] || (message["display_players"] = []);
        values.push(_decodeCakeDisplayPlayer(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_CakeDisplay_Res {
  match_id?: string;
  display_players?: CakeDisplayPlayer[];
}

// oxfmt-ignore
export function encodeS2C_CakeDisplay_Res(message: S2C_CakeDisplay_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_CakeDisplay_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_CakeDisplay_Res(message: S2C_CakeDisplay_Res, bb: ByteBuffer): void {
  // optional string match_id = 1;
  let $match_id = message["match_id"];
  if ($match_id !== undefined) {
    writeVarint32(bb, 10);
    writeString(bb, $match_id);
  }

  // repeated CakeDisplayPlayer display_players = 2;
  let array$display_players = message["display_players"];
  if (array$display_players !== undefined) {
    for (let value of array$display_players) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeCakeDisplayPlayer(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_CakeDisplay_Res(binary: Uint8Array): S2C_CakeDisplay_Res {
  return _decodeS2C_CakeDisplay_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_CakeDisplay_Res(bb: ByteBuffer): S2C_CakeDisplay_Res {
  let message: S2C_CakeDisplay_Res = {} as S2C_CakeDisplay_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional string match_id = 1;
      case 1: {
        message["match_id"] = readString(bb, readVarint32(bb));
        break;
      }

      // repeated CakeDisplayPlayer display_players = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["display_players"] || (message["display_players"] = []);
        values.push(_decodeCakeDisplayPlayer(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface CakeRewardInfo {
  id?: number;
  score?: number;
  received?: number;
  reward?: ItemInfo[];
  res?: number;
  document?: string;
  detail_type?: number;
}

// oxfmt-ignore
export function encodeCakeRewardInfo(message: CakeRewardInfo): Uint8Array {
  let bb = popByteBuffer();
  _encodeCakeRewardInfo(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeCakeRewardInfo(message: CakeRewardInfo, bb: ByteBuffer): void {
  // optional int32 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($id));
  }

  // optional int32 score = 2;
  let $score = message["score"];
  if ($score !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, intToLong($score));
  }

  // optional int32 received = 3;
  let $received = message["received"];
  if ($received !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, intToLong($received));
  }

  // repeated ItemInfo reward = 4;
  let array$reward = message["reward"];
  if (array$reward !== undefined) {
    for (let value of array$reward) {
      writeVarint32(bb, 34);
      let nested = popByteBuffer();
      _encodeItemInfo(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional int32 res = 5;
  let $res = message["res"];
  if ($res !== undefined) {
    writeVarint32(bb, 40);
    writeVarint64(bb, intToLong($res));
  }

  // optional string document = 6;
  let $document = message["document"];
  if ($document !== undefined) {
    writeVarint32(bb, 50);
    writeString(bb, $document);
  }

  // optional int32 detail_type = 7;
  let $detail_type = message["detail_type"];
  if ($detail_type !== undefined) {
    writeVarint32(bb, 56);
    writeVarint64(bb, intToLong($detail_type));
  }
}

// oxfmt-ignore
export function decodeCakeRewardInfo(binary: Uint8Array): CakeRewardInfo {
  return _decodeCakeRewardInfo(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeCakeRewardInfo(bb: ByteBuffer): CakeRewardInfo {
  let message: CakeRewardInfo = {} as CakeRewardInfo;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 id = 1;
      case 1: {
        message["id"] = readVarint32(bb);
        break;
      }

      // optional int32 score = 2;
      case 2: {
        message["score"] = readVarint32(bb);
        break;
      }

      // optional int32 received = 3;
      case 3: {
        message["received"] = readVarint32(bb);
        break;
      }

      // repeated ItemInfo reward = 4;
      case 4: {
        let limit = pushTemporaryLength(bb);
        let values = message["reward"] || (message["reward"] = []);
        values.push(_decodeItemInfo(bb));
        bb["limit"] = limit;
        break;
      }

      // optional int32 res = 5;
      case 5: {
        message["res"] = readVarint32(bb);
        break;
      }

      // optional string document = 6;
      case 6: {
        message["document"] = readString(bb, readVarint32(bb));
        break;
      }

      // optional int32 detail_type = 7;
      case 7: {
        message["detail_type"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_Winner_Notify {
  season?: Long;
  round?: Long;
  show_tag?: number;
}

// oxfmt-ignore
export function encodeS2C_Winner_Notify(message: S2C_Winner_Notify): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_Winner_Notify(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_Winner_Notify(message: S2C_Winner_Notify, bb: ByteBuffer): void {
  // optional uint64 season = 1;
  let $season = message["season"];
  if ($season !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $season);
  }

  // optional uint64 round = 2;
  let $round = message["round"];
  if ($round !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $round);
  }

  // optional int32 show_tag = 3;
  let $show_tag = message["show_tag"];
  if ($show_tag !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, intToLong($show_tag));
  }
}

// oxfmt-ignore
export function decodeS2C_Winner_Notify(binary: Uint8Array): S2C_Winner_Notify {
  return _decodeS2C_Winner_Notify(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_Winner_Notify(bb: ByteBuffer): S2C_Winner_Notify {
  let message: S2C_Winner_Notify = {} as S2C_Winner_Notify;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 season = 1;
      case 1: {
        message["season"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 round = 2;
      case 2: {
        message["round"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional int32 show_tag = 3;
      case 3: {
        message["show_tag"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_WinnerConfirm_Req {
  season?: Long;
  round?: Long;
}

// oxfmt-ignore
export function encodeC2S_WinnerConfirm_Req(message: C2S_WinnerConfirm_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_WinnerConfirm_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_WinnerConfirm_Req(message: C2S_WinnerConfirm_Req, bb: ByteBuffer): void {
  // optional uint64 season = 1;
  let $season = message["season"];
  if ($season !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $season);
  }

  // optional uint64 round = 2;
  let $round = message["round"];
  if ($round !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $round);
  }
}

// oxfmt-ignore
export function decodeC2S_WinnerConfirm_Req(binary: Uint8Array): C2S_WinnerConfirm_Req {
  return _decodeC2S_WinnerConfirm_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_WinnerConfirm_Req(bb: ByteBuffer): C2S_WinnerConfirm_Req {
  let message: C2S_WinnerConfirm_Req = {} as C2S_WinnerConfirm_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 season = 1;
      case 1: {
        message["season"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 round = 2;
      case 2: {
        message["round"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_WinnerConfirm_Res {
  season?: Long;
  round?: Long;
  show_tag?: number;
}

// oxfmt-ignore
export function encodeS2C_WinnerConfirm_Res(message: S2C_WinnerConfirm_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_WinnerConfirm_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_WinnerConfirm_Res(message: S2C_WinnerConfirm_Res, bb: ByteBuffer): void {
  // optional uint64 season = 1;
  let $season = message["season"];
  if ($season !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $season);
  }

  // optional uint64 round = 2;
  let $round = message["round"];
  if ($round !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $round);
  }

  // optional int32 show_tag = 3;
  let $show_tag = message["show_tag"];
  if ($show_tag !== undefined) {
    writeVarint32(bb, 24);
    writeVarint64(bb, intToLong($show_tag));
  }
}

// oxfmt-ignore
export function decodeS2C_WinnerConfirm_Res(binary: Uint8Array): S2C_WinnerConfirm_Res {
  return _decodeS2C_WinnerConfirm_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_WinnerConfirm_Res(bb: ByteBuffer): S2C_WinnerConfirm_Res {
  let message: S2C_WinnerConfirm_Res = {} as S2C_WinnerConfirm_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 season = 1;
      case 1: {
        message["season"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 round = 2;
      case 2: {
        message["round"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional int32 show_tag = 3;
      case 3: {
        message["show_tag"] = readVarint32(bb);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_FactoryCollect_Req {
  source?: Long;
  item?: Long;
}

// oxfmt-ignore
export function encodeC2S_FactoryCollect_Req(message: C2S_FactoryCollect_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_FactoryCollect_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_FactoryCollect_Req(message: C2S_FactoryCollect_Req, bb: ByteBuffer): void {
  // optional uint64 source = 1;
  let $source = message["source"];
  if ($source !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $source);
  }

  // optional uint64 item = 2;
  let $item = message["item"];
  if ($item !== undefined) {
    writeVarint32(bb, 16);
    writeVarint64(bb, $item);
  }
}

// oxfmt-ignore
export function decodeC2S_FactoryCollect_Req(binary: Uint8Array): C2S_FactoryCollect_Req {
  return _decodeC2S_FactoryCollect_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_FactoryCollect_Req(bb: ByteBuffer): C2S_FactoryCollect_Req {
  let message: C2S_FactoryCollect_Req = {} as C2S_FactoryCollect_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 source = 1;
      case 1: {
        message["source"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      // optional uint64 item = 2;
      case 2: {
        message["item"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_FactoryCollect_Res {
  maps?: ChessBaseData[];
  factory_item?: ItemInfo;
}

// oxfmt-ignore
export function encodeS2C_FactoryCollect_Res(message: S2C_FactoryCollect_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_FactoryCollect_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_FactoryCollect_Res(message: S2C_FactoryCollect_Res, bb: ByteBuffer): void {
  // repeated ChessBaseData maps = 1;
  let array$maps = message["maps"];
  if (array$maps !== undefined) {
    for (let value of array$maps) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeChessBaseData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // optional ItemInfo factory_item = 2;
  let $factory_item = message["factory_item"];
  if ($factory_item !== undefined) {
    writeVarint32(bb, 18);
    let nested = popByteBuffer();
    _encodeItemInfo($factory_item, nested);
    writeVarint32(bb, nested["limit"]);
    writeByteBuffer(bb, nested);
    pushByteBuffer(nested);
  }
}

// oxfmt-ignore
export function decodeS2C_FactoryCollect_Res(binary: Uint8Array): S2C_FactoryCollect_Res {
  return _decodeS2C_FactoryCollect_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_FactoryCollect_Res(bb: ByteBuffer): S2C_FactoryCollect_Res {
  let message: S2C_FactoryCollect_Res = {} as S2C_FactoryCollect_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ChessBaseData maps = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["maps"] || (message["maps"] = []);
        values.push(_decodeChessBaseData(bb));
        bb["limit"] = limit;
        break;
      }

      // optional ItemInfo factory_item = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        message["factory_item"] = _decodeItemInfo(bb);
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface C2S_FactoryMerge_Req {
  id?: Long;
}

// oxfmt-ignore
export function encodeC2S_FactoryMerge_Req(message: C2S_FactoryMerge_Req): Uint8Array {
  let bb = popByteBuffer();
  _encodeC2S_FactoryMerge_Req(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeC2S_FactoryMerge_Req(message: C2S_FactoryMerge_Req, bb: ByteBuffer): void {
  // optional uint64 id = 1;
  let $id = message["id"];
  if ($id !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, $id);
  }
}

// oxfmt-ignore
export function decodeC2S_FactoryMerge_Req(binary: Uint8Array): C2S_FactoryMerge_Req {
  return _decodeC2S_FactoryMerge_Req(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeC2S_FactoryMerge_Req(bb: ByteBuffer): C2S_FactoryMerge_Req {
  let message: C2S_FactoryMerge_Req = {} as C2S_FactoryMerge_Req;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional uint64 id = 1;
      case 1: {
        message["id"] = readVarint64(bb, /* unsigned */ true);
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_FactoryMerge_Res {
  factory_items?: ItemInfo[];
  show_items?: RewardData[];
}

// oxfmt-ignore
export function encodeS2C_FactoryMerge_Res(message: S2C_FactoryMerge_Res): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_FactoryMerge_Res(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_FactoryMerge_Res(message: S2C_FactoryMerge_Res, bb: ByteBuffer): void {
  // repeated ItemInfo factory_items = 1;
  let array$factory_items = message["factory_items"];
  if (array$factory_items !== undefined) {
    for (let value of array$factory_items) {
      writeVarint32(bb, 10);
      let nested = popByteBuffer();
      _encodeItemInfo(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }

  // repeated RewardData show_items = 2;
  let array$show_items = message["show_items"];
  if (array$show_items !== undefined) {
    for (let value of array$show_items) {
      writeVarint32(bb, 18);
      let nested = popByteBuffer();
      _encodeRewardData(value, nested);
      writeVarint32(bb, nested["limit"]);
      writeByteBuffer(bb, nested);
      pushByteBuffer(nested);
    }
  }
}

// oxfmt-ignore
export function decodeS2C_FactoryMerge_Res(binary: Uint8Array): S2C_FactoryMerge_Res {
  return _decodeS2C_FactoryMerge_Res(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_FactoryMerge_Res(bb: ByteBuffer): S2C_FactoryMerge_Res {
  let message: S2C_FactoryMerge_Res = {} as S2C_FactoryMerge_Res;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // repeated ItemInfo factory_items = 1;
      case 1: {
        let limit = pushTemporaryLength(bb);
        let values = message["factory_items"] || (message["factory_items"] = []);
        values.push(_decodeItemInfo(bb));
        bb["limit"] = limit;
        break;
      }

      // repeated RewardData show_items = 2;
      case 2: {
        let limit = pushTemporaryLength(bb);
        let values = message["show_items"] || (message["show_items"] = []);
        values.push(_decodeRewardData(bb));
        bb["limit"] = limit;
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface S2C_FactoryOpen_Notify {
  factory_open?: number;
  unlock_grids?: number[];
}

// oxfmt-ignore
export function encodeS2C_FactoryOpen_Notify(message: S2C_FactoryOpen_Notify): Uint8Array {
  let bb = popByteBuffer();
  _encodeS2C_FactoryOpen_Notify(message, bb);
  return toUint8Array(bb);
}

// oxfmt-ignore
function _encodeS2C_FactoryOpen_Notify(message: S2C_FactoryOpen_Notify, bb: ByteBuffer): void {
  // optional int32 factory_open = 1;
  let $factory_open = message["factory_open"];
  if ($factory_open !== undefined) {
    writeVarint32(bb, 8);
    writeVarint64(bb, intToLong($factory_open));
  }

  // repeated uint32 unlock_grids = 2;
  let array$unlock_grids = message["unlock_grids"];
  if (array$unlock_grids !== undefined) {
    let packed = popByteBuffer();
    for (let value of array$unlock_grids) {
      writeVarint32(packed, value);
    }
    writeVarint32(bb, 18);
    writeVarint32(bb, packed["offset"]);
    writeByteBuffer(bb, packed);
    pushByteBuffer(packed);
  }
}

// oxfmt-ignore
export function decodeS2C_FactoryOpen_Notify(binary: Uint8Array): S2C_FactoryOpen_Notify {
  return _decodeS2C_FactoryOpen_Notify(wrapByteBuffer(binary));
}

// oxfmt-ignore
function _decodeS2C_FactoryOpen_Notify(bb: ByteBuffer): S2C_FactoryOpen_Notify {
  let message: S2C_FactoryOpen_Notify = {} as S2C_FactoryOpen_Notify;

  end_of_message: while (!isAtEnd(bb)) {
    let tag = readVarint32(bb);

    switch (tag >>> 3) {
      case 0:
        break end_of_message;

      // optional int32 factory_open = 1;
      case 1: {
        message["factory_open"] = readVarint32(bb);
        break;
      }

      // repeated uint32 unlock_grids = 2;
      case 2: {
        let values = message["unlock_grids"] || (message["unlock_grids"] = []);
        if ((tag & 7) === 2) {
          let outerLimit = pushTemporaryLength(bb);
          while (!isAtEnd(bb)) {
            values.push(readVarint32(bb) >>> 0);
          }
          bb["limit"] = outerLimit;
        } else {
          values.push(readVarint32(bb) >>> 0);
        }
        break;
      }

      default:
        skipUnknownField(bb, tag & 7);
    }
  }

  return message;
}

// oxfmt-ignore
export interface Long {
  low: number;
  high: number;
  unsigned: boolean;
}

// oxfmt-ignore
interface ByteBuffer {
  bytes: Uint8Array;
  offset: number;
  limit: number;
}

// oxfmt-ignore
function pushTemporaryLength(bb: ByteBuffer): number {
  let length = readVarint32(bb);
  let limit = bb["limit"];
  bb["limit"] = bb["offset"] + length;
  return limit;
}

// oxfmt-ignore
function skipUnknownField(bb: ByteBuffer, type: number): void {
  switch (type) {
    case 0: while (readByte(bb) & 0x80) { } break;
    case 2: skip(bb, readVarint32(bb)); break;
    case 5: skip(bb, 4); break;
    case 1: skip(bb, 8); break;
    default: throw new Error(`Unimplemented type: ${type}`);
  }
}

// oxfmt-ignore
function stringToLong(value: string): Long {
  return {
    "low": value.charCodeAt(0) | (value.charCodeAt(1) << 16),
    "high": value.charCodeAt(2) | (value.charCodeAt(3) << 16),
    "unsigned": false,
  };
}

// oxfmt-ignore
function longToString(value: Long): string {
  let low = value["low"];
  let high = value["high"];
  return String.fromCharCode(
    low & 0xFFFF,
    low >>> 16,
    high & 0xFFFF,
    high >>> 16);
}

// The code below was modified from https://github.com/protobufjs/bytebuffer.js
// which is under the Apache License 2.0.

// oxfmt-ignore
let f32 = new Float32Array(1);
// oxfmt-ignore
let f32_u8 = new Uint8Array(f32.buffer);

// oxfmt-ignore
let f64 = new Float64Array(1);
// oxfmt-ignore
let f64_u8 = new Uint8Array(f64.buffer);

// oxfmt-ignore
function intToLong(value: number): Long {
  value |= 0;
  return {
    "low": value,
    "high": value >> 31,
    "unsigned": value >= 0,
  };
}

// oxfmt-ignore
let bbStack: ByteBuffer[] = [];

// oxfmt-ignore
function popByteBuffer(): ByteBuffer {
  const bb = bbStack.pop();
  if (!bb) return { "bytes": new Uint8Array(64), "offset": 0, "limit": 0 };
  bb["offset"] = bb["limit"] = 0;
  return bb;
}

// oxfmt-ignore
function pushByteBuffer(bb: ByteBuffer): void {
  bbStack.push(bb);
}

// oxfmt-ignore
function wrapByteBuffer(bytes: Uint8Array): ByteBuffer {
  return { "bytes": bytes, "offset": 0, "limit": bytes.length };
}

// oxfmt-ignore
function toUint8Array(bb: ByteBuffer): Uint8Array {
  let bytes = bb["bytes"];
  let limit = bb["limit"];
  return bytes.length === limit ? bytes : bytes.subarray(0, limit);
}

// oxfmt-ignore
function skip(bb: ByteBuffer, offset: number): void {
  if (bb["offset"] + offset > bb["limit"]) {
    throw new Error('Skip past limit');
  }
  bb["offset"] += offset;
}

// oxfmt-ignore
function isAtEnd(bb: ByteBuffer): boolean {
  return bb["offset"] >= bb["limit"];
}

// oxfmt-ignore
function grow(bb: ByteBuffer, count: number): number {
  let bytes = bb["bytes"];
  let offset = bb["offset"];
  let limit = bb["limit"];
  let finalOffset = offset + count;
  if (finalOffset > bytes.length) {
    let newBytes = new Uint8Array(finalOffset * 2);
    newBytes.set(bytes);
    bb["bytes"] = newBytes;
  }
  bb["offset"] = finalOffset;
  if (finalOffset > limit) {
    bb["limit"] = finalOffset;
  }
  return offset;
}

// oxfmt-ignore
function advance(bb: ByteBuffer, count: number): number {
  let offset = bb["offset"];
  if (offset + count > bb["limit"]) {
    throw new Error('Read past limit');
  }
  bb["offset"] += count;
  return offset;
}

// oxfmt-ignore
function readBytes(bb: ByteBuffer, count: number): Uint8Array {
  let offset = advance(bb, count);
  return bb["bytes"].subarray(offset, offset + count);
}

// oxfmt-ignore
function writeBytes(bb: ByteBuffer, buffer: Uint8Array): void {
  let offset = grow(bb, buffer.length);
  bb["bytes"].set(buffer, offset);
}

// oxfmt-ignore
function readString(bb: ByteBuffer, count: number): string {
  // Sadly a hand-coded UTF8 decoder is much faster than subarray+TextDecoder in V8
  let offset = advance(bb, count);
  let fromCharCode = String.fromCharCode;
  let bytes = bb["bytes"];
  let invalid = '\uFFFD';
  let text = '';

  for (let i = 0; i < count; i++) {
    let c1 = bytes[i + offset], c2: number, c3: number, c4: number, c: number;

    // 1 byte
    if ((c1 & 0x80) === 0) {
      text += fromCharCode(c1);
    }

    // 2 bytes
    else if ((c1 & 0xE0) === 0xC0) {
      if (i + 1 >= count) text += invalid;
      else {
        c2 = bytes[i + offset + 1];
        if ((c2 & 0xC0) !== 0x80) text += invalid;
        else {
          c = ((c1 & 0x1F) << 6) | (c2 & 0x3F);
          if (c < 0x80) text += invalid;
          else {
            text += fromCharCode(c);
            i++;
          }
        }
      }
    }

    // 3 bytes
    else if ((c1 & 0xF0) === 0xE0) {
      if (i + 2 >= count) text += invalid;
      else {
        c2 = bytes[i + offset + 1];
        c3 = bytes[i + offset + 2];
        if (((c2 | (c3 << 8)) & 0xC0C0) !== 0x8080) text += invalid;
        else {
          c = ((c1 & 0x0F) << 12) | ((c2 & 0x3F) << 6) | (c3 & 0x3F);
          if (c < 0x0800 || (c >= 0xD800 && c <= 0xDFFF)) text += invalid;
          else {
            text += fromCharCode(c);
            i += 2;
          }
        }
      }
    }

    // 4 bytes
    else if ((c1 & 0xF8) === 0xF0) {
      if (i + 3 >= count) text += invalid;
      else {
        c2 = bytes[i + offset + 1];
        c3 = bytes[i + offset + 2];
        c4 = bytes[i + offset + 3];
        if (((c2 | (c3 << 8) | (c4 << 16)) & 0xC0C0C0) !== 0x808080) text += invalid;
        else {
          c = ((c1 & 0x07) << 0x12) | ((c2 & 0x3F) << 0x0C) | ((c3 & 0x3F) << 0x06) | (c4 & 0x3F);
          if (c < 0x10000 || c > 0x10FFFF) text += invalid;
          else {
            c -= 0x10000;
            text += fromCharCode((c >> 10) + 0xD800, (c & 0x3FF) + 0xDC00);
            i += 3;
          }
        }
      }
    }

    else text += invalid;
  }

  return text;
}

// oxfmt-ignore
function writeString(bb: ByteBuffer, text: string): void {
  // Sadly a hand-coded UTF8 encoder is much faster than TextEncoder+set in V8
  let n = text.length;
  let byteCount = 0;

  // Write the byte count first
  for (let i = 0; i < n; i++) {
    let c = text.charCodeAt(i);
    if (c >= 0xD800 && c <= 0xDBFF && i + 1 < n) {
      c = (c << 10) + text.charCodeAt(++i) - 0x35FDC00;
    }
    byteCount += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  writeVarint32(bb, byteCount);

  let offset = grow(bb, byteCount);
  let bytes = bb["bytes"];

  // Then write the bytes
  for (let i = 0; i < n; i++) {
    let c = text.charCodeAt(i);
    if (c >= 0xD800 && c <= 0xDBFF && i + 1 < n) {
      c = (c << 10) + text.charCodeAt(++i) - 0x35FDC00;
    }
    if (c < 0x80) {
      bytes[offset++] = c;
    } else {
      if (c < 0x800) {
        bytes[offset++] = ((c >> 6) & 0x1F) | 0xC0;
      } else {
        if (c < 0x10000) {
          bytes[offset++] = ((c >> 12) & 0x0F) | 0xE0;
        } else {
          bytes[offset++] = ((c >> 18) & 0x07) | 0xF0;
          bytes[offset++] = ((c >> 12) & 0x3F) | 0x80;
        }
        bytes[offset++] = ((c >> 6) & 0x3F) | 0x80;
      }
      bytes[offset++] = (c & 0x3F) | 0x80;
    }
  }
}

// oxfmt-ignore
function writeByteBuffer(bb: ByteBuffer, buffer: ByteBuffer): void {
  let offset = grow(bb, buffer["limit"]);
  let from = bb["bytes"];
  let to = buffer["bytes"];

  // This for loop is much faster than subarray+set on V8
  for (let i = 0, n = buffer["limit"]; i < n; i++) {
    from[i + offset] = to[i];
  }
}

// oxfmt-ignore
function readByte(bb: ByteBuffer): number {
  return bb["bytes"][advance(bb, 1)];
}

// oxfmt-ignore
function writeByte(bb: ByteBuffer, value: number): void {
  let offset = grow(bb, 1);
  bb["bytes"][offset] = value;
}

// oxfmt-ignore
function readFloat(bb: ByteBuffer): number {
  let offset = advance(bb, 4);
  let bytes = bb["bytes"];

  // Manual copying is much faster than subarray+set in V8
  f32_u8[0] = bytes[offset++];
  f32_u8[1] = bytes[offset++];
  f32_u8[2] = bytes[offset++];
  f32_u8[3] = bytes[offset++];
  return f32[0];
}

// oxfmt-ignore
function writeFloat(bb: ByteBuffer, value: number): void {
  let offset = grow(bb, 4);
  let bytes = bb["bytes"];
  f32[0] = value;

  // Manual copying is much faster than subarray+set in V8
  bytes[offset++] = f32_u8[0];
  bytes[offset++] = f32_u8[1];
  bytes[offset++] = f32_u8[2];
  bytes[offset++] = f32_u8[3];
}

// oxfmt-ignore
function readDouble(bb: ByteBuffer): number {
  let offset = advance(bb, 8);
  let bytes = bb["bytes"];

  // Manual copying is much faster than subarray+set in V8
  f64_u8[0] = bytes[offset++];
  f64_u8[1] = bytes[offset++];
  f64_u8[2] = bytes[offset++];
  f64_u8[3] = bytes[offset++];
  f64_u8[4] = bytes[offset++];
  f64_u8[5] = bytes[offset++];
  f64_u8[6] = bytes[offset++];
  f64_u8[7] = bytes[offset++];
  return f64[0];
}

// oxfmt-ignore
function writeDouble(bb: ByteBuffer, value: number): void {
  let offset = grow(bb, 8);
  let bytes = bb["bytes"];
  f64[0] = value;

  // Manual copying is much faster than subarray+set in V8
  bytes[offset++] = f64_u8[0];
  bytes[offset++] = f64_u8[1];
  bytes[offset++] = f64_u8[2];
  bytes[offset++] = f64_u8[3];
  bytes[offset++] = f64_u8[4];
  bytes[offset++] = f64_u8[5];
  bytes[offset++] = f64_u8[6];
  bytes[offset++] = f64_u8[7];
}

// oxfmt-ignore
function readInt32(bb: ByteBuffer): number {
  let offset = advance(bb, 4);
  let bytes = bb["bytes"];
  return (
    bytes[offset] |
    (bytes[offset + 1] << 8) |
    (bytes[offset + 2] << 16) |
    (bytes[offset + 3] << 24)
  );
}

// oxfmt-ignore
function writeInt32(bb: ByteBuffer, value: number): void {
  let offset = grow(bb, 4);
  let bytes = bb["bytes"];
  bytes[offset] = value;
  bytes[offset + 1] = value >> 8;
  bytes[offset + 2] = value >> 16;
  bytes[offset + 3] = value >> 24;
}

// oxfmt-ignore
function readInt64(bb: ByteBuffer, unsigned: boolean): Long {
  return {
    "low": readInt32(bb),
    "high": readInt32(bb),
    "unsigned": unsigned,
  };
}

// oxfmt-ignore
function writeInt64(bb: ByteBuffer, value: Long): void {
  writeInt32(bb, value["low"]);
  writeInt32(bb, value["high"]);
}

// oxfmt-ignore
function readVarint32(bb: ByteBuffer): number {
  let c = 0;
  let value = 0;
  let b: number;
  do {
    b = readByte(bb);
    if (c < 32) value |= (b & 0x7F) << c;
    c += 7;
  } while (b & 0x80);
  return value;
}

// oxfmt-ignore
function writeVarint32(bb: ByteBuffer, value: number): void {
  value >>>= 0;
  while (value >= 0x80) {
    writeByte(bb, (value & 0x7f) | 0x80);
    value >>>= 7;
  }
  writeByte(bb, value);
}

// oxfmt-ignore
function readVarint64(bb: ByteBuffer, unsigned: boolean): Long {
  let part0 = 0;
  let part1 = 0;
  let part2 = 0;
  let b: number;

  b = readByte(bb); part0 = (b & 0x7F); if (b & 0x80) {
    b = readByte(bb); part0 |= (b & 0x7F) << 7; if (b & 0x80) {
      b = readByte(bb); part0 |= (b & 0x7F) << 14; if (b & 0x80) {
        b = readByte(bb); part0 |= (b & 0x7F) << 21; if (b & 0x80) {

          b = readByte(bb); part1 = (b & 0x7F); if (b & 0x80) {
            b = readByte(bb); part1 |= (b & 0x7F) << 7; if (b & 0x80) {
              b = readByte(bb); part1 |= (b & 0x7F) << 14; if (b & 0x80) {
                b = readByte(bb); part1 |= (b & 0x7F) << 21; if (b & 0x80) {

                  b = readByte(bb); part2 = (b & 0x7F); if (b & 0x80) {
                    b = readByte(bb); part2 |= (b & 0x7F) << 7;
                  }
                }
              }
            }
          }
        }
      }
    }
  }

  return {
    "low": part0 | (part1 << 28),
    "high": (part1 >>> 4) | (part2 << 24),
    "unsigned": unsigned,
  };
}

// oxfmt-ignore
function writeVarint64(bb: ByteBuffer, value: Long): void {
  let part0 = value["low"] >>> 0;
  let part1 = ((value["low"] >>> 28) | (value["high"] << 4)) >>> 0;
  let part2 = value["high"] >>> 24;

  // ref: src/google/protobuf/io/coded_stream.cc
  let size =
    part2 === 0 ?
      part1 === 0 ?
        part0 < 1 << 14 ?
          part0 < 1 << 7 ? 1 : 2 :
          part0 < 1 << 21 ? 3 : 4 :
        part1 < 1 << 14 ?
          part1 < 1 << 7 ? 5 : 6 :
          part1 < 1 << 21 ? 7 : 8 :
      part2 < 1 << 7 ? 9 : 10;

  let offset = grow(bb, size);
  let bytes = bb["bytes"];

    if (size >= 10) bytes[offset + 9] = (part2 >>> 7) & 0x01;
    if (size >= 9) bytes[offset + 8] = size !== 9 ? part2 | 0x80 : part2 & 0x7f;
    if (size >= 8) bytes[offset + 7] = size !== 8 ? (part1 >>> 21) | 0x80 : (part1 >>> 21) & 0x7f;
    if (size >= 7) bytes[offset + 6] = size !== 7 ? (part1 >>> 14) | 0x80 : (part1 >>> 14) & 0x7f;
    if (size >= 6) bytes[offset + 5] = size !== 6 ? (part1 >>> 7) | 0x80 : (part1 >>> 7) & 0x7f;
    if (size >= 5) bytes[offset + 4] = size !== 5 ? part1 | 0x80 : part1 & 0x7f;
    if (size >= 4) bytes[offset + 3] = size !== 4 ? (part0 >>> 21) | 0x80 : (part0 >>> 21) & 0x7f;
    if (size >= 3) bytes[offset + 2] = size !== 3 ? (part0 >>> 14) | 0x80 : (part0 >>> 14) & 0x7f;
    if (size >= 2) bytes[offset + 1] = size !== 2 ? (part0 >>> 7) | 0x80 : (part0 >>> 7) & 0x7f;
    if (size >= 1) bytes[offset] = size !== 1 ? part0 | 0x80 : part0 & 0x7f;
}

// oxfmt-ignore
function readVarint32ZigZag(bb: ByteBuffer): number {
  let value = readVarint32(bb);

  // ref: src/google/protobuf/wire_format_lite.h
  return (value >>> 1) ^ -(value & 1);
}

// oxfmt-ignore
function writeVarint32ZigZag(bb: ByteBuffer, value: number): void {
  // ref: src/google/protobuf/wire_format_lite.h
  writeVarint32(bb, (value << 1) ^ (value >> 31));
}

// oxfmt-ignore
function readVarint64ZigZag(bb: ByteBuffer): Long {
  let value = readVarint64(bb, /* unsigned */ false);
  let low = value["low"];
  let high = value["high"];
  let flip = -(low & 1);

  // ref: src/google/protobuf/wire_format_lite.h
  return {
    "low": ((low >>> 1) | (high << 31)) ^ flip,
    "high": (high >>> 1) ^ flip,
    "unsigned": false,
  };
}

// oxfmt-ignore
function writeVarint64ZigZag(bb: ByteBuffer, value: Long): void {
  let low = value["low"];
  let high = value["high"];
  let flip = high >> 31;

  // ref: src/google/protobuf/wire_format_lite.h
  writeVarint64(bb, {
    "low": (low << 1) ^ flip,
    "high": ((high << 1) | (low >>> 31)) ^ flip,
    "unsigned": false,
  });
}

// 生成器会保留当前协议未使用的编解码辅助函数；显式引用避免类型检查将其误判为死代码。
void stringToLong;
void longToString;
void readFloat;
void writeFloat;
void readDouble;
void writeDouble;
void readInt64;
void writeInt64;
void readVarint32ZigZag;
void writeVarint32ZigZag;
void readVarint64ZigZag;
void writeVarint64ZigZag;
