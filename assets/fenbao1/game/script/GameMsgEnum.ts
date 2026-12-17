/**游戏内派发消息 */
export const GameMsgType = {
  /**打开选择开牌界面 */
  openUIXZkaipai: "openUIXZkaipai",
  /**点击选择卡牌item */
  clickxzkaipaiitem : "clickxzkaipaiitem"
}

export class GameMsgEnum {
  private static _self: GameMsgEnum = null;
  public static get Self(): GameMsgEnum {
    if (GameMsgEnum._self == null) GameMsgEnum._self = new GameMsgEnum();
    return GameMsgEnum._self;
  }
  
}