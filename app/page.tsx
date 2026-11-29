import { Suspense } from "react";
import { connection } from "next/server";
import { GameClient } from "../components/GameClient";
import { readLeaderboardEntries } from "../server/leaderboard";

async function Game() {
  await connection();
  const initialLeaderboard = readLeaderboardEntries().slice(0, 50);

  return <GameClient initialLeaderboard={initialLeaderboard} />;
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="w-full h-screen bg-[#0B1120]" />}>
      <Game />
    </Suspense>
  );
}
