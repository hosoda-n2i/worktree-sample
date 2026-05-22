# Claude 並列開発 × git worktree

このリポジトリの中核ナレッジ。
Claude Code（または他の AI コーディングエージェント）を **複数同時に**動かして開発する際、git worktree がなぜ必要で、どう運用するか。

## なぜ worktree が必要か

AI エージェントを単一ディレクトリで使うとき、次の問題が必ず起きる:

1. **ブランチ切り替え事故**: エージェントが `git switch` してしまい、未コミットの作業を巻き込む
2. **CI / dev server の競合**: 1 つの dev server を別タスクが横取りする
3. **コンテキスト汚染**: 別 issue の調査ログが混ざる
4. **並列性ゼロ**: 「タスク A を待ってからタスク B」になる

worktree を使うと:

| 課題 | 解決 |
|---|---|
| ブランチ切り替え事故 | worktree ごとにディレクトリが分かれるので発生しない |
| dev server 競合 | worktree ごとに独立した dev server を立てる |
| コンテキスト汚染 | エージェントセッションを worktree に紐付ける |
| 並列性 | 物理的に並列に走らせられる |

## 運用ルール（重要）

このリポジトリでは以下を「最優先ルール」として運用する。
これは個人 dotfiles（`~/.claude/CLAUDE.md`）でも明文化されている。

### Rule 1: ブランチ作業は必ず worktree で

メインの作業ディレクトリで `git checkout -b` や `git stash` を使わない。
新しい作業 = 必ず `git worktree add` で新しいディレクトリを切る。

### Rule 2: 1 worktree = 1 Claude セッション = 1 タスク

ディレクトリ・セッション・タスクを 1:1:1 で対応させる。
1 つの Claude セッションに複数のタスクを詰め込まない。

### Rule 3: 他 worktree への直接操作を禁止

Claude セッション A が、別 worktree B のファイルを直接 Read/Write/Edit/Grep してはいけない。
B に対する作業は、B に常駐する Claude セッション B に依頼する。

これは:

- 並列作業の独立性維持
- 相手 Claude のコンテキストとの干渉防止
- 「ある瞬間にどの Claude がどの worktree の所有者か」が一目で分かる

ための原則。

### Rule 4: cmux などのターミナルマルチプレクサで管理する

複数 Claude セッションを動かす以上、画面管理ツールが必要。
このリポジトリでは [cmux](https://github.com/) ベースでの運用を想定（個人 dotfiles に詳細）。

## 典型ワークフロー

ユーザーから「issue #42 をやって」と言われた場合:

### Step 1: メインセッションが worktree を切る

メインセッションは "司令塔"。実際の実装は別セッションに委譲する。

```bash
# メインセッション側
cd ~/develop/worktree-sample
git worktree add ../worktree-sample-issue-42 -b issue-42
```

### Step 2: VSCode マルチルートワークスペースに追加

```jsonc
// ~/team/worktree-sample-worktrees.code-workspace
{
  "folders": [
    { "name": "main", "path": "../develop/worktree-sample" },
    { "name": "#42 ユーザー検索", "path": "../develop/worktree-sample-issue-42" }
  ],
  "settings": {}
}
```

worktree を切るたびに必ずこのファイルも更新する。

### Step 3: 新しいペインで Claude を起動

cmux を使うなら:

```bash
cmux new-split right
cmux send --surface $SURF "cd ../worktree-sample-issue-42\n"
cmux send --surface $SURF "claude --dangerously-skip-permissions --model claude-sonnet-4-6\n"
```

ペインに名前を付けて識別:

```bash
cmux rename-tab --surface $SURF "Subagent-issue-42"
```

### Step 4: タスクをブリーフとして投げる

Claude セッション間で会話履歴は共有されない。**self-contained なブリーフ**を渡す。

```bash
# メインセッション側で /tmp にブリーフ作成
cat > /tmp/issue-42-brief.md <<'EOF'
# Task: issue #42 ユーザー検索機能

## 着手前に読むこと
- AGENT.md と .ai-guide/ 配下の全ファイル
- documents/03-worktree-workflow.md

## 目標
ユーザー検索 API を追加。`/api/users/search?q=...` で部分一致検索。

## 制約
- 既存の Prisma スキーマを変えない
- テストを書く
- coffee-time:brew で Critical/Major 0 件にする
EOF

# サブセッションに依頼
cmux send --surface $SURF "/tmp/issue-42-brief.md を読んで作業してくれ\n"
```

### Step 5: 完了検知

サブセッションが処理中かどうかは、画面に `esc to interrupt` が出ているかで判断:

```bash
until ! cmux read-screen --surface $SURF | grep -q "esc to interrupt"; do
  sleep 10
done
```

これは「サブに DONE ファイルを書かせる」設計より確実。サブ側は Claude Code のデフォルト挙動で
「完了 → ユーザーへ報告 → 入力待ち」になり、入力待ち時に `esc to interrupt` が消える。

### Step 6: 結果回収

```bash
cmux read-screen --surface $SURF --scrollback
```

結果に Critical / Major 指摘が残っていれば、追加の修正指示を投げる。

### Step 7: マージ後の片付け

```bash
# メインセッション側
cd ~/develop/worktree-sample
git worktree remove ../worktree-sample-issue-42
git branch -d issue-42
git fetch --prune

# code-workspace ファイルから該当 folder エントリを削除
```

cmux のペインも `close-surface` でクリーンアップ。

## アンチパターン

### ❌ メインセッションが他 worktree を grep する

「サブの進捗を見たいから」と、メインセッションから別 worktree 内を `grep` / `Read` して観測する。
これは Rule 3 違反。サブに「進捗を `/tmp/issue-42-progress.md` に書いて」と依頼するのが正しい。

### ❌ サブセッションに `git push` させずにメインからまとめて push

worktree 1:1 ルールが崩れる。サブが自分の worktree の push まで責任を持つ。

### ❌ 1 つの Claude セッションで複数 worktree を渡り歩く

`cd` で worktree を移動するセッションを作ってはいけない。コンテキストが汚染される。

### ❌ `node_modules` をシンボリックリンクで共有する

worktree 間で依存差分のある PR が出ると壊れる。`pnpm install` を各 worktree で実行する。

### ❌ メインの dev server を使い回す

worktree A の dev server で worktree B のコードを見ようとする。ポートを分けて独立起動する。

## 推奨スケール

経験則として:

- 同時 worktree 数: **2〜4 が現実的**。5 を超えると人間側が追えなくなる
- 同時 Claude セッション数: worktree 数と同じか、+1（メイン司令塔）
- 1 セッションが触るブランチ: 1 つだけ

## モデルと effort の使い分け

サブセッションを起動するときは task の重さに応じて model と effort を選ぶ:

| 重さ | model | effort |
|---|---|---|
| 軽微（import 修正、lint fix） | `claude-haiku-4-5` | medium |
| 中規模（feature 実装） | `claude-sonnet-4-6` | high |
| 重い（設計判断、大規模リファクタ） | `claude-opus-4-7` | high〜xhigh |

`--model` を省略してデフォルト任せにしない。
`/effort` も起動直後に必ず指定する。
