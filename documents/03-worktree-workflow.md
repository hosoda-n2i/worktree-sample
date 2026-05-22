# worktree 運用ワークフロー

このリポジトリでの実際の作業の流れ。

## 前提

- このリポジトリは **non-bare** 構成でスタート。普通の `git clone` で始まる。
- bare 構成に移行したい場合は [04-bare-repo-setup.md](./04-bare-repo-setup.md) を参照。
- DB は docker-compose 経由の PostgreSQL。

## 1. 初回セットアップ

```bash
git clone git@github.com:hosoda-n2i/worktree-sample.git
cd worktree-sample
cp .env.example .env
pnpm install
pnpm db:up                    # PostgreSQL 起動
pnpm prisma:migrate           # マイグレーション適用
pnpm dev                      # http://localhost:3000
```

## 2. 新しい issue / feature に着手する

### 2.1 worktree を切る

```bash
# 親ディレクトリ（~/develop など）から
cd ~/develop

# main から派生してブランチ切る場合
git -C worktree-sample worktree add ../worktree-sample-issue-42 -b issue-42

# 既存リモートブランチを開く場合（同僚の PR をローカルで動かすとか）
git -C worktree-sample worktree add ../worktree-sample-pr-58 origin/feature/pr-58
```

### 2.2 worktree 側の初期化

worktree は `.gitignore` ファイルを継承しないので、ローカル設定ファイルを手で揃える:

```bash
cd ../worktree-sample-issue-42

# .env のコピー（DB ポートを変えたいなら編集）
cp ../worktree-sample/.env .env

# 依存インストール（pnpm の content store で実体は重複しない）
pnpm install

# Prisma クライアントは worktree ごとに必要
pnpm prisma:generate
```

### 2.3 DB をどうするか

3 つの選択肢がある:

#### (A) 単一 DB を共有（おすすめ・小規模）

- main 側の `worktree-sample/` で起動した DB（5432）を、全 worktree が `DATABASE_URL` で参照する。
- マイグレーション競合に注意。同時に異なるスキーマ変更を試すなら避ける。

#### (B) worktree ごとに DB を立てる（並列スキーマ実験向け）

- 各 worktree の `.env` で `POSTGRES_PORT` を 5433, 5434... に変更。
- `DATABASE_URL` も `localhost:5433` に書き換える。
- それぞれで `pnpm db:up` する。`container_name` が `worktree-sample-db` で固定されているので、`docker-compose.yml` 側の `container_name` を `worktree-sample-${POSTGRES_PORT}` のように動的にするか、`container_name` 行を削るのが安全。

#### (C) 単一 DB + スキーマ分離

- ポートは 5432 のまま、`DATABASE_URL` の `?schema=public` を `?schema=issue_42` のように切り分ける。
- マイグレーションを worktree ごとに独立して試せる。
- Prisma のマルチスキーマ機能と組み合わせるとさらに柔軟。

→ **このリポジトリのデフォルトは (A)**。複雑なスキーマ実験が出てきたら (B) か (C) に切り替える。

### 2.4 開発

```bash
pnpm dev                      # localhost:3000（衝突するならポート変更）
pnpm prisma:studio            # localhost:5555
```

複数 worktree で `pnpm dev` するなら `PORT=3001 pnpm dev` のようにずらす。

## 3. PR を作る

```bash
# worktree-sample-issue-42 内で
git add -A
git commit -m "feat: ..."
git push -u origin issue-42
gh pr create
```

## 4. PR マージ後の片付け

```bash
# main 側（worktree-sample/）に戻る
cd ~/develop/worktree-sample
git switch main
git pull

# worktree を削除
git worktree remove ../worktree-sample-issue-42

# ブランチを削除（ローカルに残るので）
git branch -d issue-42

# リモート追跡情報の掃除
git fetch --prune
```

`git worktree remove` で `.git/worktrees/` 配下の管理情報も自動で消える。

## 5. ありがちなトラブル

### `fatal: '<branch>' is already checked out at '...'`

同じブランチを 2 つの worktree で開こうとしている。
新しいブランチを切るか、もう片方の worktree を `git worktree remove` する。

### `git worktree remove` が失敗する

```
fatal: '...' contains modified or untracked files, use --force to delete it
```

未コミット変更がある。`git -C <path> status` で確認してから判断:

- 重要 → commit / stash してから retry
- 捨てて OK → `git worktree remove --force <path>`

### `pnpm install` が遅い / `node_modules` がでかい

`pnpm` の global store がそもそも hard link 共有するので、実体は 1 つだけ。
それでも気になるなら `.pnpm-store` のパスを揃える設定を `~/.npmrc` で:

```
store-dir=~/.pnpm-store
```

### worktree 内の `prisma generate` が古い

`pnpm install` → `postinstall` で `prisma generate` が走る設定にしてある（`package.json` の `postinstall` 参照）。
手動で更新したいときは `pnpm prisma:generate`。

## 6. AI エージェント（Claude Code）と組み合わせる

worktree 1 つ = Claude セッション 1 つで運用すると並列開発が安全になる。
詳細は [05-claude-parallel-development.md](./05-claude-parallel-development.md) を参照。
