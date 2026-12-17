import { _decorator } from 'cc';
import BaseModel from 'db://assets/script/Base/BaseModel';

/** 对手信息 */
export interface MatchOpponent {
    id: string;
    name: string;
    tier: string;
    headId: number;
    rankScore: number;
    deckPreview: string[];
}

/** 匹配结果会话（同步模拟用） */
export class MatchSession {
    public seed: number = 0;
    public mode: string = '';
    public opponent: MatchOpponent | null = null;
    public elapsedTime: number = 0;
    public log: string[] = [];
}

/**
 * 匹配数据模型：内置模拟对手池 + 匹配参数，提供可复现的本地同步模拟
 */
export class MatchModel extends BaseModel {
    /** 匹配参数 */
    private _minSearchTime: number = 2;
    private _maxSearchTime: number = 6;
    private _opponentPool: MatchOpponent[] = [
        { id: 'opp_001', name: '张伟', tier: '青铜', headId: 1, rankScore: 100, deckPreview: ['火球', '盾卫', '刺客'] },
        { id: 'opp_002', name: '王芳', tier: '白银', headId: 2, rankScore: 200, deckPreview: ['冰霜', '弓手', '治疗'] },
        { id: 'opp_003', name: '李强', tier: '黄金', headId: 1, rankScore: 350, deckPreview: ['雷击', '守卫', '法师'] },
        { id: 'opp_004', name: '刘洋', tier: '铂金', headId: 2, rankScore: 500, deckPreview: ['连击', '暗杀', '护盾'] },
        { id: 'opp_005', name: '陈静', tier: '钻石', headId: 1, rankScore: 780, deckPreview: ['双倍', '爆发', '无敌'] },
    ];

    public getMinSearchTime(): number { return this._minSearchTime; }
    public getMaxSearchTime(): number { return this._maxSearchTime; }

    /** 从对手池取一个（按 seed 可复现） */
    public pickOpponent(seed: number, mode: string): MatchOpponent {
        const r = this.roll(seed, this._opponentPool.length);
        const base = this._opponentPool[r];
        // 按模式微调段位名称
        const tierShown = mode === 'rank' ? '(' + base.tier + '·排位)' : '(' + base.tier + ')';
        return {
            id: base.id,
            name: base.name,
            tier: tierShown,
            headId: base.headId,
            rankScore: base.rankScore,
            deckPreview: base.deckPreview.slice(),
        };
    }

    /** 可复现随机：线性同余 */
    public roll(seed: number, range: number): number {
        if (range <= 0) return 0;
        let s = (seed * 9301 + 49297) % 233280;
        return Math.floor((s / 233280) * range);
    }

    /** 创建一次本地同步会话 */
    public createSession(mode: string): MatchSession {
        const session = new MatchSession();
        session.seed = Date.now();
        session.mode = mode;
        return session;
    }

    /** 推进会话（返回是否已匹配成功） */
    public advance(session: MatchSession, dt: number, maxTime: number): boolean {
        session.elapsedTime += dt;
        if (session.elapsedTime >= maxTime) {
            if (!session.opponent) {
                session.opponent = this.pickOpponent(session.seed, session.mode);
                session.log.push('match_found:' + session.opponent.id);
            }
            return true;
        }
        return false;
    }
}
