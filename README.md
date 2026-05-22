# worktree-sample

`git worktree` を使った **Claude 並列開発** のナレッジリポジトリ。
Next.js + Prisma 7 + pnpm + PostgreSQL の最小構成を題材に、bare/non-bare の違いや worktree 運用の実例をまとめている。

## クイックスタート

```bash
cp .env.example .env
pnpm install
pnpm db:up
pnpm prisma:migrate
pnpm dev
```

## ドキュメント

worktree とエージェント並列開発に関する詳細は `documents/` 配下にまとめている。
**最初に読むなら 01 → 02 → 05 の順**。bare 構成に踏み込むなら 04 まで読む。

| ファイル | 内容 |
|---|---|
| [documents/01-bare-vs-non-bare-repo.md](./documents/01-bare-vs-non-bare-repo.md) | bare repo と non-bare repo の違い、それぞれの内部構造と使いどころ |
| [documents/02-worktree-basics.md](./documents/02-worktree-basics.md) | `git worktree` の基本コマンド、ディレクトリ構成パターン、注意点 |
| [documents/03-worktree-workflow.md](./documents/03-worktree-workflow.md) | このリポジトリで実際に使う日常ワークフロー（DB 運用も含む） |
| [documents/04-bare-repo-setup.md](./documents/04-bare-repo-setup.md) | bare 構成への新規セットアップ / 既存 non-bare からの移行手順 |
| [documents/05-claude-parallel-development.md](./documents/05-claude-parallel-development.md) | Claude を複数並列で動かす際の運用ルール（中核ナレッジ） |

## 技術スタック

- Next.js 15 (App Router)
- React 19
- Prisma 7 (PostgreSQL)
- pnpm 9
- PostgreSQL 17 (docker-compose)

## 主なスクリプト

| コマンド | 内容 |
|---|---|
| `pnpm dev` | Next.js 開発サーバー起動 |
| `pnpm build` | プロダクションビルド |
| `pnpm typecheck` | TypeScript 型チェック |
| `pnpm db:up` | PostgreSQL コンテナ起動 |
| `pnpm db:down` | PostgreSQL コンテナ停止 |
| `pnpm db:reset` | DB ボリュームごとリセット |
| `pnpm prisma:migrate` | Prisma マイグレーション適用 |
| `pnpm prisma:studio` | Prisma Studio 起動 |

## ディレクトリ構成

```
.
├── docker/postgres/        # PostgreSQL の Dockerfile と init スクリプト
├── documents/              # worktree 運用ナレッジ（このリポジトリの本体）
├── prisma/schema.prisma    # Prisma スキーマ
├── src/
│   ├── app/                # Next.js App Router
│   └── lib/prisma.ts       # PrismaClient シングルトン
├── docker-compose.yml
├── .env.example
└── package.json
```
