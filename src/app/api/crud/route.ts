import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { action, payload } = body;

  switch (action) {

    // Simpan hasil match setelah game selesai
    case "saveMatch": {
      const { data, error } = await supabase
        .from("xo")
        .insert({
          player_id:      payload.player_id,
          player_name:    payload.player_name,
          result:         payload.result,
          board_final:    payload.board_final,
          ai_commentary:  payload.ai_commentary,
          player_pattern: payload.player_pattern,
          move_count:     payload.move_count,
          rematch_streak: payload.rematch_streak,
        });

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true, data });
    }

    // Ambil histori match milik player tertentu
    case "getHistory": {
      const { data, error } = await supabase
        .from("xo")
        .select("*")
        .eq("player_id", payload.player_id)
        .order("created_at", { ascending: false })
        .limit(payload.limit ?? 20);

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true, data });
    }

    // Ambil profil player: pola, streak, win rate — untuk AI memory
    case "getProfile": {
      const { data, error } = await supabase
        .from("xo")
        .select("result, player_pattern, move_count, rematch_streak, board_final")
        .eq("player_id", payload.player_id)
        .order("created_at", { ascending: false })
        .limit(10);

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true, data });
    }

    // Ambil leaderboard: rank by rematch_streak tertinggi
    case "getLeaderboard": {
      const { data, error } = await supabase
        .from("xo")
        .select("player_id, player_name, result, rematch_streak, created_at")
        .order("rematch_streak", { ascending: false })
        .limit(10);

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true, data });
    }

    // Reset semua data leaderboard — hapus semua row di tabel xo
    case "resetLeaderboard": {
      const { error } = await supabase
        .from("xo")
        .delete()
        .neq("id", "00000000-0000-0000-0000-000000000000");

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true });
    }

    default:
      return NextResponse.json({ error: "Action tidak dikenal." }, { status: 400 });
  }
}