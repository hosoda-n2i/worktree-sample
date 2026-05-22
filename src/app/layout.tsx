import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "worktree-sample",
  description: "git worktree × Claude 並列開発のナレッジリポジトリ",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
