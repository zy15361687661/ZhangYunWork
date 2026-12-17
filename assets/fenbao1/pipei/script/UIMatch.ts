import { _decorator, Button, find, instantiate, Label, Node, Sprite, SpriteFrame } from 'cc';
import BaseView from 'db://assets/script/Base/BaseView';
import { SoundManager } from 'db://assets/script/Message/SoundManager';
import { Game_FenBao1_Type } from 'db://assets/script/Message/UIEnum';
import UIMgr, { GameView_Cengji } from 'db://assets/script/Message/UIMgr';
import ResMgr, { BundleType } from 'db://assets/script/Message/ResMgr';
import { LoginData } from 'db://assets/login/script/LoginData';
import { MatchModel, MatchOpponent, MatchSession } from './MatchModel';

const { ccclass, property } = _decorator;

/** 匹配界面状态 */
enum MatchState {
    Idle,
    Searching,     // 转盘滚动中
    Decelerating,  // 转盘减速中
    Matched,       // 已命中并显示对手
}

/**
 * UIMatch：匹配对局界面
 * 采用 DraftShowdown 风格的横向轮盘(Roulette)匹配动效：
 *   8 个对手槽位水平循环滚动 → 减速 → 定格命中对手 → 显示对手信息。
 * 对外提供 onMatchAnimEnd(cb) 回调，供动画结束后衔接后续逻辑。
 */
@ccclass('UIMatch')
export class UIMatch extends BaseView {
    private _mode: string = 'rank';
    private _state: MatchState = MatchState.Idle;
    private _model: MatchModel = new MatchModel();
    private _session: MatchSession | null = null;
    private _searchTime: number = 0;
    private _maxSearchTime: number = 5;
    private _countdown: number = 0;

    /** 转盘参数 */
    private _slotCount: number = 8;
    private _spacing: number = 280;
    private _speed: number = 900;          // 滚动速度 px/s
    private _decelDuration: number = 1.4;  // 减速时长 s
    private _decelTimer: number = 0;
    private _totalWidth: number = 0;
    private _hitIndex: number = -1;
    private _hitStartX: number = 0;
    private _slots: Node[] = [];
    private _onAnimEnd: (() => void) | null = null;

    protected _searchRoot: Node | null = null;
    protected _matchRoot: Node | null = null;
    protected _roulette: Node | null = null;
    protected _slotTemplate: Node | null = null;
    protected _startBtn: Button | null = null;
    protected _cancelBtn: Button | null = null;
    protected _backBtn: Button | null = null;
    protected _statusLabel: Label | null = null;
    protected _timerLabel: Label | null = null;
    protected _oppName: Label | null = null;
    protected _oppTier: Label | null = null;
    protected _oppDeck: Label | null = null;
    protected _oppHead: Sprite | null = null;
    protected _myName: Label | null = null;

    protected _myTouxiang: SpriteFrame | null = null;
    protected _oppTouxiang: SpriteFrame | null = null;

    public init(): void {
        super.init();
        this._cengji = GameView_Cengji.UI;
        this.EventList.push();
    }

    protected onLoad(): void {
        super.onLoad();
        this._searchRoot = this.centerNode.getChildByName('searchPanel');
        this._matchRoot = this.centerNode.getChildByName('matchPanel');
        this._roulette = this._searchRoot ? this._searchRoot.getChildByName('roulette') : null;
        this._slotTemplate = this._roulette ? this._roulette.getChildByName('slot') : null;

        this._statusLabel = this._searchRoot ? this._searchRoot.getChildByName('statusLabel').getComponent(Label) : null;
        this._timerLabel = this._searchRoot ? this._searchRoot.getChildByName('timerLabel').getComponent(Label) : null;
        this._cancelBtn = this._searchRoot ? this._searchRoot.getChildByName('btnCancel').getComponent(Button) : null;

        this._oppName = this._matchRoot ? this._matchRoot.getChildByName('oppName').getComponent(Label) : null;
        this._oppTier = this._matchRoot ? this._matchRoot.getChildByName('oppTier').getComponent(Label) : null;
        this._oppDeck = this._matchRoot ? this._matchRoot.getChildByName('oppDeck').getComponent(Label) : null;
        this._oppHead = this._matchRoot ? this._matchRoot.getChildByName('oppHead').getComponent(Sprite) : null;
        this._startBtn = this._matchRoot ? this._matchRoot.getChildByName('btnStart').getComponent(Button) : null;
        this._backBtn = this._matchRoot ? this._matchRoot.getChildByName('btnBack').getComponent(Button) : null;
        this._myName = this.centerNode.getChildByName('myName') ? this.centerNode.getChildByName('myName').getComponent(Label) : null;
    }

    start() {
        this._state = MatchState.Searching;
        this._session = this._model.createSession(this._mode);
        this._searchTime = 0;
        this._maxSearchTime = this.randomIn(this._model.getMinSearchTime(), this._model.getMaxSearchTime());

        this.initPlayerName();
        this.loadTouxiang(this.bindTouxiang.bind(this));
        this.buildRoulette();

        if (this._startBtn) this._startBtn.node.on('click', this.onStart, this);
        if (this._cancelBtn) this._cancelBtn.node.on('click', this.onCancel, this);
        if (this._backBtn) this._backBtn.node.on('click', this.onBack, this);
    }

    /**
     * 对外回调接口：转盘动画结束后触发
     * @param cb 动画结束回调
     */
    public onMatchAnimEnd(cb: () => void): void {
        this._onAnimEnd = cb;
    }

    /**
     * 构建横向轮盘：8 个对手槽位循环排列
     */
    protected buildRoulette(): void {
        if (!this._roulette || !this._slotTemplate || !this._session) return;
        this._slotTemplate.active = false;
        this._slots = [];
        this._totalWidth = this._spacing * this._slotCount;

        for (let i = 0; i < this._slotCount; i++) {
            const node: Node = instantiate(this._slotTemplate);
            node.parent = this._roulette;
            node.active = true;
            const x = i * this._spacing - this._totalWidth / 2;
            node.setPosition(x, 0, 0);

            const opp: MatchOpponent = this._model.pickOpponent(this._session.seed + i * 7, this._mode);
            const label = node.getChildByName('Label');
            if (label) {
                label.getComponent(Label).string = opp.name;
            }
            // 命中槽位用匹配到的对手
            if (i === this._hitIndex) {
                const target = this._session.opponent;
                if (target && label) {
                    label.getComponent(Label).string = target.name;
                }
            }
            this._slots.push(node);
        }
    }

    update(dt: number) {
        if (!this._session) return;

        if (this._state === MatchState.Searching) {
            this._searchTime += dt;
            if (this._timerLabel) {
                this._timerLabel.string = this._searchTime.toFixed(1) + 's';
            }
            this.scrollRoulette(dt);

            if (this._model.advance(this._session, dt, this._maxSearchTime)) {
                this.beginDecelerate();
            }
        } else if (this._state === MatchState.Decelerating) {
            this.decelerateRoulette(dt);
        }
    }

    /** 水平循环滚动 */
    protected scrollRoulette(dt: number): void {
        const move = this._speed * dt;
        for (let i = 0; i < this._slots.length; i++) {
            const node = this._slots[i];
            node.setPosition(node.position.x - move, node.position.y, node.position.z);
            // 出左界后接到最右端（无限循环）
            if (node.position.x < -this._totalWidth / 2 - this._spacing) {
                node.setPosition(node.position.x + this._totalWidth, node.position.y, node.position.z);
            }
        }
    }

    /** 进入减速：确定命中槽位，准备停稳 */
    protected beginDecelerate(): void {
        this._state = MatchState.Decelerating;
        this._decelTimer = 0;
        if (this._session) {
            this._hitIndex = this._model.roll(this._session.seed, this._slotCount);
            // 命中槽位名字更新为实际匹配到的对手
            const target = this._session.opponent;
            if (target && this._slots[this._hitIndex]) {
                const label = this._slots[this._hitIndex].getChildByName('Label');
                if (label) {
                    label.getComponent(Label).string = target.name;
                }
            }
            if (this._hitIndex >= 0 && this._slots[this._hitIndex]) {
                this._hitStartX = this._slots[this._hitIndex].position.x;
            }
        }
    }

    /** 减速收敛：目标槽位平滑滚动到正中央(x=0) */
    protected decelerateRoulette(dt: number): void {
        if (this._hitIndex < 0 || this._hitIndex >= this._slots.length) {
            this.finishHit();
            return;
        }
        this._decelTimer += dt;
        const p = Math.min(this._decelTimer / this._decelDuration, 1);
        const eased = 1 - Math.pow(1 - p, 3); // cubic out 缓动

        const targetCurrentX = this._slots[this._hitIndex].position.x;
        const targetGoalX = this._hitStartX * (1 - eased); // 从 _hitStartX 平滑到 0
        const delta = targetGoalX - targetCurrentX;

        for (let i = 0; i < this._slots.length; i++) {
            const node = this._slots[i];
            node.setPosition(node.position.x + delta, node.position.y, node.position.z);
        }

        if (p >= 1) {
            this.finishHit();
        }
    }

    /** 定格命中：显示对手信息并触发对外回调 */
    protected finishHit(): void {
        this._state = MatchState.Matched;
        this._countdown = 5;
        this.schedule(this.tickCountdown, 1, Infinity);
        this.refreshView();
        // 对外动画结束回调
        if (this._onAnimEnd) {
            this._onAnimEnd();
        }
    }

    protected refreshView() {
        if (this._searchRoot) this._searchRoot.active = (this._state === MatchState.Searching || this._state === MatchState.Decelerating);
        if (this._matchRoot) this._matchRoot.active = (this._state === MatchState.Matched);

        if (this._state === MatchState.Matched) {
            this.applyOpponent(this._session ? this._session.opponent : null);
        }
    }

    protected tickCountdown() {
        if (this._state !== MatchState.Matched) return;
        this._countdown -= 1;
        if (this._statusLabel) {
            this._statusLabel.string = this._countdown > 0 ? '对手已确认，' + this._countdown + '秒后开始' : '开始对局！';
        }
        if (this._countdown <= 0) {
            this.unschedule(this.tickCountdown);
            this.onStart();
        }
    }

    protected applyOpponent(opp: MatchOpponent | null) {
        if (!opp) return;
        if (this._oppName) this._oppName.string = opp.name;
        if (this._oppTier) this._oppTier.string = opp.tier;
        if (this._oppDeck) this._oppDeck.string = '卡组：' + opp.deckPreview.join(' / ');

        const head = opp.headId === 2 ? this._oppTouxiang : this._myTouxiang;
        if (this._oppHead && head) {
            this._oppHead.spriteFrame = head;
        }
    }

    protected initPlayerName() {
        if (this._myName) {
            const data = LoginData.Self;
            if (data && data.myJson && data.myJson.length > 0 && data.myJson[0].json && data.myJson[0].json.name) {
                this._myName.string = '我：' + data.myJson[0].json.name;
            } else {
                this._myName.string = '我：玩家';
            }
        }
    }

    protected loadTouxiang(cb: Function) {
        ResMgr.fenbaoLoad_Image('pipei/image/touxiang', (ok: boolean, frame: SpriteFrame) => {
            if (ok) {
                this._myTouxiang = frame;
                cb && cb();
            }
        }, BundleType.fenbao1);
        ResMgr.fenbaoLoad_Image('pipei/image/touxiang2', (ok: boolean, frame: SpriteFrame) => {
            if (ok) {
                this._oppTouxiang = frame;
            }
        }, BundleType.fenbao1);
    }

    protected bindTouxiang() {
        if (this._oppHead) this._oppHead.spriteFrame = this._oppTouxiang || this._myTouxiang;
    }

    protected onStart() {
        SoundManager.Ins.playClick();
        this.cleanupMatch();
        UIMgr.show(Game_FenBao1_Type.UIGame, () => {
            UIMgr.close('pipei/prefab/UIMatch');
        });
    }

    protected onCancel() {
        SoundManager.Ins.playClick();
        this._state = MatchState.Idle;
        this.cleanupMatch();
        this.uiClose();
    }

    protected onBack() {
        SoundManager.Ins.playClick();
        this._state = MatchState.Idle;
        this.cleanupMatch();
        this.uiClose();
    }

    protected cleanupMatch() {
        this.unschedule(this.tickCountdown);
        this._session = null;
        // 清理槽位
        for (let i = 0; i < this._slots.length; i++) {
            const node = this._slots[i];
            if (node && node.isValid) node.destroy();
        }
        this._slots = [];
    }

    public uiClose() {
        this.cleanupMatch();
        if (this._startBtn) this._startBtn.node.off('click', this.onStart, this);
        if (this._cancelBtn) this._cancelBtn.node.off('click', this.onCancel, this);
        if (this._backBtn) this._backBtn.node.off('click', this.onBack, this);
        super.uiClose();
    }

    protected randomIn(min: number, max: number): number {
        return min + Math.random() * (max - min);
    }
}