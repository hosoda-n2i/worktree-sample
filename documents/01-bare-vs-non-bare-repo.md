# bare repo / non-bare repo の違い

worktree 運用を理解するうえで最初に押さえておくべき概念。

## 一行で

- **non-bare repo** = 普段使う Git リポジトリ。ワーキングツリー（= 実際のファイル）と `.git/` ディレクトリの両方を持つ。
- **bare repo** = ワーキングツリーを持たず、`.git/` の中身だけが入った "サーバー側のリポジトリ" 形式。`git clone --bare` で作る。

## 内部構造の比較

### non-bare repo（普通の clone）

```
worktree-sample/
├── .git/                  ← Git の管理データ
│   ├── HEAD
│   ├── refs/
│   ├── objects/
│   ├── config
│   └── ...
├── src/                   ← 実ファイル（ワーキングツリー）
├── package.json
└── ...
```

- `git clone <url>` のデフォルト挙動。
- `.git/` 配下に Git の内部データが入っており、その**外側のディレクトリ全体**がワーキングツリー。
- `git switch <branch>` でカレントディレクトリのファイルが書き換わる。同時に複数ブランチを開けない（これが worktree が必要になる理由）。

### bare repo（`git clone --bare` / `git init --bare`）

```
worktree-sample.git/        ← 慣習として末尾に .git を付ける
├── HEAD
├── refs/
├── objects/
├── config
├── packed-refs
└── worktrees/              ← worktree 追加後にできる
    └── feature-x/
```

- ワーキングツリーが**存在しない**。`.git/` の中身がリポジトリのルートに直接置かれる。
- そのため `git switch` や `git commit` をそこで直接実行する想定ではない。
- GitHub / GitLab などの "サーバー側" でホストされているのは bare repo 形式。
- ローカルで bare を使う動機は **「リポジトリ管理データと作業ディレクトリを完全に分離して、worktree を複数並べる中心地にする」** ため。

## 実コマンドの違い

| 操作 | non-bare | bare |
|---|---|---|
| 作成 | `git clone <url>` | `git clone --bare <url> repo.git` |
| ワーキングツリー | 自動で作られる | なし。`git worktree add` で別ディレクトリに切る |
| `git status` | 動く | 動かない（ワーキングツリーがないため） |
| `git commit` | リポジトリ内で動く | bare ディレクトリ内では動かない。worktree 内で行う |
| `git fetch` | 動く | 動く |
| `git push` | 動く | 動く |

## どちらを使うべきか

### non-bare で十分なケース

- ブランチを 1〜2 個しか同時に触らない
- ブランチ切り替え時に `git stash` / `git switch` で済む
- 並列で CI / dev server を動かさない

→ 普通の `git clone` で OK。`git worktree add ../foo` で worktree を追加するときは「**親リポジトリの**`.git/worktrees/foo` 配下」に管理情報が書かれる。

### bare のほうが向いているケース

- **3 つ以上のブランチを同時並行で触る**（PR レビュー対応中に別の issue を着手、など）
- **AI エージェント（Claude Code 等）を並列で動かす**：各 worktree に 1 エージェントずつ常駐させる運用
- **メインの作業ディレクトリを「特権的」にしたくない**（main を触る誘惑が消える）
- monorepo で `pnpm` のキャッシュやビルド成果物を worktree ごとに完全独立させたい

→ `git clone --bare` で中心リポジトリを作り、main を含むすべてのブランチを worktree として切り出す。

## 「メインの作業ディレクトリ」という考え方の罠

non-bare 構成だと、clone した最初のディレクトリ（例: `worktree-sample/`）が暗黙に "メイン" になる。
そこで作業しがちだが、worktree 並列運用に慣れてくると次の問題が出る:

1. メインで作業中のブランチを切り替えたくなる → 他の worktree との依存で動けなくなる
2. メイン = `main` ブランチ という想定がチームで揺れる
3. AI エージェントを並列で走らせるとき、「メインだけ特別扱い」のルールが増える

bare 構成だと、**すべての worktree が対等**。`main` も他の feature ブランチも同じ位置づけになる。

→ 詳細は [04-bare-repo-setup.md](./04-bare-repo-setup.md) を参照。

## 参考

- `git help worktree`
- [Git Tools - Worktrees (Pro Git Book)](https://git-scm.com/book/en/v2/Git-Tools-Worktrees)
