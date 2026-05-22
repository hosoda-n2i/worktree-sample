import { prisma } from "@/lib/prisma";

export default async function Home() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  return (
    <main style={{ padding: 32, fontFamily: "system-ui, sans-serif" }}>
      <h1>worktree-sample</h1>
      <p>git worktree × Claude 並列開発のナレッジリポジトリ。</p>
      <section style={{ marginTop: 24 }}>
        <h2>Users ({users.length})</h2>
        <ul>
          {users.map((user) => (
            <li key={user.id}>
              {user.name} — {user.email}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
