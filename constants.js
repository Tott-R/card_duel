
export const INITIAL_LIFE = 5;
export const MAX_CARDS = 10;

export const CARDS = {
  1: {
    value: 1,
    effect: "カウンター",
    description: "相手が10を出した場合、相手のライフを3削る。",
    icon: "fa-shield-halved",
    color: "bg-blue-600"
  },
  2: {
    value: 2,
    effect: "引き分け",
    description: "強制的に引き分けにし、相手の効果を無効にする。",
    icon: "fa-equals",
    color: "bg-gray-500"
  },
  3: {
    value: 3,
    effect: "増強",
    description: "勝利時：以降、自分の全カードの数字を常に+1する。",
    icon: "fa-arrow-trend-up",
    color: "bg-green-600"
  },
  4: {
    value: 4,
    effect: "弱体",
    description: "勝利時：以降、相手の全カードの数字を常に-1する。",
    icon: "fa-arrow-trend-down",
    color: "bg-red-500"
  },
  5: {
    value: 5,
    effect: "回復",
    description: "バトル前に自分のライフを1回復する。",
    icon: "fa-heart",
    color: "bg-pink-500"
  },
  6: {
    value: 6,
    effect: "反転",
    description: "このターンのみ、数字が小さい方が勝利する。",
    icon: "fa-repeat",
    color: "bg-purple-600"
  },
  7: {
    value: 7,
    effect: "無効",
    description: "相手のカードの効果をすべて無効化する。",
    icon: "fa-ban",
    color: "bg-orange-600"
  },
  8: {
    value: 8,
    effect: "削り",
    description: "勝利時：通常ダメージに加え、さらにライフを2削る。",
    icon: "fa-burst",
    color: "bg-rose-700"
  },
  9: {
    value: 9,
    effect: "集中",
    description: "次のターンのみ、自分のカードの数字を+2する。",
    icon: "fa-bolt",
    color: "bg-yellow-500"
  },
  10: {
    value: 10,
    effect: "剛撃",
    description: "特殊効果なし。最大の数字だがカウンターに弱い。",
    icon: "fa-weight-hanging",
    color: "bg-slate-700"
  }
};
