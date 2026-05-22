# bare repo 構成への移行 / 新規セットアップ

このリポジトリは初期状態で **non-bare** だが、worktree を多用するなら **bare** 構成への移行を推奨する。

## 移行で得られるもの

- すべての worktree が対等。"メイン" という概念がなくなる
- `main/` も他のブランチと同じく worktree として開く
- リポジトリ管理データ（`.bare/`）と作業ディレクトリが完全分離
- Claude を 5〜10 並列で動かすときの所有権ルールが明快になる（[05-claude-parallel-development.md](./05-claude-parallel-development.md) 参照）

## 完成形

```
~/develop/worktree-sample/
├── .bare/                 ← bare repo 本体（git の中身が直接ここに）
├── .git                   ← .bare を指すテキストファイル（worktree から見上げる用）
├── main/                  ← main の worktree
├── issue-42/              ← feature ブランチの worktree
└── issue-55/              ← bugfix ブランチの worktree
```

`.git` がディレクトリではなく **テキストファイル**になっている点が non-bare との大きな違い。

## 新規にゼロから bare 構成を作る場合

```bash
mkdir -p ~/develop/worktree-sample
cd ~/develop/worktree-sample

# 1. bare clone する（隠しディレクトリ名にしておくと見た目が綺麗）
git clone --bare git@github.com:hosoda-n2i/worktree-sample.git .bare

# 2. .git ファイル（テキスト）を作って .bare を指させる
echo "gitdir: ./.bare" > .git

# 3. fetch 設定を整える（bare clone のデフォルトはリモート追跡が弱い）
git --git-dir=./.bare config remote.origin.fetch "+refs/heads/*:refs/remotes/origin/*"
git fetch origin

# 4. main を worktree として切り出す
git worktree add main main
```

これで `cd main` すれば普通のリポジトリのように使える。

## 既存の non-bare 構成から bare に移行する場合

`worktree-sample/` を non-bare で運用していた状態から bare へ。

> ⚠️ **未コミットの変更がないこと**を必ず確認してから実行する。

```bash
# 一旦別名に退避
cd ~/develop
mv worktree-sample worktree-sample.old

# 新しい bare 構成のディレクトリを作る
mkdir worktree-sample
cd worktree-sample

# 既存ローカルリポジトリから bare clone（ネットワーク不要）
git clone --bare ../worktree-sample.old/.git .bare
echo "gitdir: ./.bare" > .git

# fetch 設定
git --git-dir=./.bare config remote.origin.fetch "+refs/heads/*:refs/remotes/origin/*"
git fetch origin

# main の worktree を切り出し
git worktree add main main

# 動作確認後、退避した古いリポジトリを削除
cd ~/develop
rm -rf worktree-sample.old
```

退避した `worktree-sample.old` には `node_modules` や `.env` も入っているので、必要なら新しい `main/` 側に手でコピーしてから消す:

```bash
cp worktree-sample.old/.env worktree-sample/main/.env
```

## bare 構成での worktree 追加

`.bare` 構成では、リポジトリのルート（`~/develop/worktree-sample/`）から相対パスで worktree を切る:

```bash
cd ~/develop/worktree-sample

# 新しいブランチを切って worktree として開く
git worktree add issue-42 -b issue-42

# 既存のリモートブランチを開く
git worktree add issue-58 origin/issue-58
```

ディレクトリ構成:

```
worktree-sample/
├── .bare/
├── .git
├── main/
└── issue-42/   ← 今追加した
```

## bare 構成での日常運用

`main/` も他の worktree と完全に対等になる:

```bash
cd ~/develop/worktree-sample/main
git pull
pnpm install
pnpm dev
```

`main/` から fetch しても、`issue-42/` から fetch しても、参照しているのは同じ `.bare/`。
よってどの worktree から `git fetch` してもすべての worktree のリモート追跡が更新される。

## worktree の削除

non-bare 構成と同じ:

```bash
cd ~/develop/worktree-sample
git worktree remove issue-42
git branch -d issue-42
```

## 注意点

### `.git` がファイルなので IDE が混乱することがある

VSCode などは `.git` ディレクトリを期待することがある。worktree（`main/` など）の中では `.git` ファイル（テキスト）が `gitdir: /Users/.../.bare/worktrees/main` を指しているので問題ないが、リポジトリのルート (`worktree-sample/`) を開くと混乱することがある。
**IDE で開くのは `main/` などの worktree であって、`worktree-sample/` のルートではない** ということを徹底する。

### `git clone --bare` のデフォルト fetch 設定

通常 `git clone --bare` は `remote.origin.fetch` が `+refs/heads/*:refs/heads/*` になっており、リモート追跡 (`refs/remotes/origin/*`) を作らない。
このため `git fetch` してもブランチが `refs/heads/*` に直接書かれる挙動になる。
セットアップ手順で `+refs/heads/*:refs/remotes/origin/*` に上書きしているのはこれを直すため。

### hook / config はリポジトリで 1 つ

`.bare/hooks/` や `.bare/config` はすべての worktree で共通。worktree ごとに hook を変えたい場合は `core.hooksPath` を worktree の `.git/config`（= `.bare/worktrees/<name>/config`）で個別設定する。
