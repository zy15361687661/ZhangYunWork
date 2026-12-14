import { _decorator, Component, Node } from 'cc';
import { BundleType } from '../../script/Message/ResMgr';
export enum Game_Login_Type {
    /**游戏层级界面 */
    GameView = "GameView",
    /**登录界面 */
    UILogin = "UIlogin",
}

export enum Game_FenBao1_Type {
    
}

export enum Game_FenBao2_Type {
    
}


export class UIEnum {


    private static _self: UIEnum = null;
    public static get Self(): UIEnum {
        if (UIEnum._self == null) {
            UIEnum._self = new UIEnum();
        }
        return UIEnum._self;
    }

    constructor() {
        this.initData();
    }

    private loginlist: string[] = [];
    private fenbao1list: string[] = [];
    private fenbao2list: string[] = [];


    private initData() {
        this.loginlist = [];
        this.fenbao1list = [];
        this.fenbao2list = [];

        for (const key in Game_Login_Type) {
            //console.log("分包名称:", BundlesName[key]);
            this.loginlist.push(Game_Login_Type[key]);
        }

        for (const key in Game_FenBao1_Type) {
            //console.log("分包名称:", BundlesName[key]);
            this.fenbao1list.push(Game_FenBao1_Type[key]);
        }
       
        for (const key in Game_FenBao2_Type) {
            //console.log("分包名称:", BundlesName[key]);
            this.fenbao2list.push(Game_FenBao2_Type[key]);
        }
    }

    /**
     * 根据UI名称判断属于那个BundleType
     * @param uiname 
     * @returns 
     */
    panduanBundleType(uiname: string): BundleType {
        let _type = BundleType.Login;
        if (this.fenbao1list.indexOf(uiname) >= 0) {
            _type = BundleType.fenbao1
        } else if (this.fenbao2list.indexOf(uiname) >= 0) {
            _type = BundleType.fenbao2
        }
        return _type;
    }
}


