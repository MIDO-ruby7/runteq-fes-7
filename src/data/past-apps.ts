/**
 * 過去のRUNTEQ祭の作品。
 * 前回サイト https://github.com/MIDO-ruby7/RUNTEQ_Festival には作品の一覧が残っていなかったので、
 * ここは差し替え用の空欄です。実在の名前は入れず、このファイルを編集して埋めてください。
 */
export type PastApp = {
  id: string;
  edition: string;
  name: string;
  author: string;
  summary: string;
  url: string;
};

export const pastApps: PastApp[] = [
  {
    id: "slot-1",
    edition: "第？回",
    name: "（作品名）",
    author: "（作者名）",
    summary: "差し替え用の見本カードです。作品名と作者名を書いてください。",
    url: "",
  },
  {
    id: "slot-2",
    edition: "第？回",
    name: "（作品名）",
    author: "（作者名）",
    summary: "公開URLがあれば url に入れてください。空ならリンクは出ません。",
    url: "",
  },
  {
    id: "slot-3",
    edition: "第？回",
    name: "（作品名）",
    author: "（作者名）",
    summary: "卒業生の作品も、在校生の作品も、ここに並べられます。",
    url: "",
  },
  {
    id: "slot-4",
    edition: "第？回",
    name: "（作品名）",
    author: "（作者名）",
    summary: "編集するファイルは src/data/past-apps.ts です。",
    url: "",
  },
];
