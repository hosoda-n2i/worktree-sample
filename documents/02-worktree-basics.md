# git worktree の基礎

`git worktree` は **1 つの Git リポジトリから複数のワーキングツリー（チェックアウト先）を同時に持つ** 仕組み。

## 何が嬉しいのか

`git switch` でブランチを切り替えると、カレントディレクトリのファイル全体が書き換わる。
作業途中なら `git stash` するか、コミットしないと切り替えできない。

これが地味に重い。具体的には:

- `node_modules` が依存差分で再 install になる
- 起動中の dev server / docker / DB が（場合によって）整合性を失う
- IDE のキャッシュ / 開いてたファイルが見えなくなる
- AI エージェントに「このブランチ作業中だから邪魔しないで」と伝える手段がない

worktree は **ブランチごとに別ディレクトリを持つ** ことで、これらをすべて回避する。
それぞれ独立した `node_modules` / dev server / Claude セッションを持てる。

## 最小コマンド集

### 追加

```bash
# 新しいブランチを切ってそれを worktree として開く
git worktree add ../worktree-sample-issue-42 -b issue-42

# 既存ブランチを worktree として開く（リモート追跡ブランチからも可）
git worktree add ../worktree-sample-issue-42 origin/issue-42
```

ディレクトリ命名は <**プロジェクト名**>-<**識別子**> の規約にしておくと、
`ls ~/develop/worktree-sample*` で一覧できて運用が楽。

### 一覧

```bash
git worktree list
# /Users/me/develop/worktree-sample             abc1234 [main]
# /Users/me/develop/worktree-sample-issue-42    def5678 [issue-42]
```

### 削除（PR マージ後など）

```bash
# 1. ブランチがマージ済みであることを確認
git worktree remove ../worktree-sample-issue-42

# 2. ブランチも消す（リモートで削除済みなら）
git branch -d issue-42

# 3. リモートの追跡情報を整理
git fetch --prune
```

`git worktree remove` は dirty（未コミット変更あり）だと失敗する。
本当に捨ててよいなら `--force` を付けるが、**事故防止のためにまず `git status` で確認**。

### 切り離された worktree の掃除

ディレクトリだけ手で `rm -rf` してしまった worktree は管理情報だけ残ることがある:

```bash
git worktree prune
```

これで `.git/worktrees/` 配下のゴミが消える。

## ディレクトリ構成のパターン

### パターン A: 兄弟ディレクトリ（推奨）

```
~/develop/
├── worktree-sample/                  ← main の worktree
├── worktree-sample-issue-42/         ← feature
└── worktree-sample-issue-55/         ← bugfix
```

- 横に並ぶのでパスが短い
- `ls develop/worktree-sample*` で一覧
- IDE のマルチルートワークスペースに登録しやすい（[Worktree ↔ VSCode 同期](https://github.com/) のルール参照）

### パターン B: 親ディレクトリ配下

```
~/develop/worktree-sample/
├── main/                  ← worktree
├── issue-42/              ← worktree
└── .bare/                 ← bare repo 本体（bare 運用時）
```

- bare 運用ならこちらが綺麗。`.bare` 命名でリポジトリ本体が隠れる
- ただし `cd ~/develop/worktree-sample/main && ...` のようにパスが 1 階層深くなる

このリポジトリでは **パターン A** を推奨（既存プロジェクトの慣習に合わせるため）。

## 注意点

### `node_modules` は共有しない

worktree ごとに `pnpm install` する。
シンボリックリンクで共有してはいけない（依存差分がある PR で壊れる）。

`pnpm` のグローバル content-addressable store によって、実体は重複インストールされない（hard link で再利用される）ので、ディスクは気にならない。

### 同じブランチを 2 つの worktree でチェックアウトできない

```bash
# main は worktree-sample/ で開いている状態で
git worktree add ../another-main main
# → fatal: 'main' is already checked out at '...'
```

これは Git の仕様。同じブランチで作業したいなら新しいブランチを切る (`-b new-branch`)。

### `.env` などローカルファイルは worktree ごとにコピーが必要

`.gitignore` で除外しているファイルは worktree 作成時に**コピーされない**。
新しい worktree を切ったら `.env` をコピーする習慣を付ける:

```bash
git worktree add ../worktree-sample-issue-42 -b issue-42
cp .env ../worktree-sample-issue-42/.env
```

### DB ポート衝突

worktree ごとに `docker compose up` すると 5432 ポートが衝突する。
`.env` の `POSTGRES_PORT` を変える（5433, 5434, ...）か、共通の DB を 1 つだけ立てて参照する運用を取る。
詳細は [03-worktree-workflow.md](./03-worktree-workflow.md) の DB セクション参照。
