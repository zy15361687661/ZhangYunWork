import { _decorator, Component, Node } from 'cc';
import ResMgr, { BundleType } from '../../script/Message/ResMgr';
import UtilTool from '../../script/tool/UtilTools';
import { Game_FenBao1_Type, Sound } from '../../script/Message/UIEnum';
export enum LoginJsonData {
    userdata = "userdata",  //角色信息
}

/**登录最大加载文件数量 */
const LoadMax: number = 3;

export class LoginData {
    private static _self: LoginData = null;
    public static get Self(): LoginData {
        if (LoginData._self == null) {
            LoginData._self = new LoginData();
        }
        return LoginData._self;
    }

    myJson: { key: string, json: any }[] = [];

    private JsonList: string[] = [
        LoginJsonData.userdata
    ]

    /**当前加载文件数量 */
    private curloadval: number = 0;

    public loadAssets(cb: Function) {
        this.loadJson(cb);
        this.loadPreHall(cb);
        this.loadPreSound(cb);
    }

    /**加载登录必要的json文件 */
    private async loadJson(cb: Function) {
        for (let i = 0; i < this.JsonList.length; i++) {
            await ResMgr.fenbaoLoad_Json("json/" + this.JsonList[i], (isscuess: boolean, _json) => {
                if (isscuess) {
                    this.curloadval++;
                    this.myJson.push({ key: this.JsonList[i], json: _json })
                    cb && cb(UtilTool.Math.getBfbXiaoshu(this.curloadval, LoadMax));
                }
            }, BundleType.Login)
        }
    }

    /**预加载大厅数据 */
    private async loadPreHall(cb: Function) {
        await ResMgr.fenbaoPreLoad_Prefab(Game_FenBao1_Type.UIHall, () => {
            this.curloadval++;
            cb && cb(UtilTool.Math.getBfbXiaoshu(this.curloadval, LoadMax));
        }, BundleType.fenbao1)
    }

    /**预加载背景音效 */
    private async loadPreSound(cb: Function) {
        await ResMgr.fenbaoPreLoad_Sound(Sound.BGM, () => {
            this.curloadval++;
            cb && cb(UtilTool.Math.getBfbXiaoshu(this.curloadval, LoadMax));
        },BundleType.fenbao1)
    }
}


