import type { MatchEvent, WeatherType } from "../shared/gameTypes";

export interface CommentaryLine {
  id: number;
  text: string;
  tone: "neutral" | "excited" | "goal" | "dramatic";
}

interface CommentaryContext {
  homeName: string;
  awayName: string;
  homeScore: number;
  awayScore: number;
  weather: WeatherType;
  winnerName: string | null;
}

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

class CommentaryEngine {
  private nextId = 1;
  private voiceEnabled = true;
  private muted = false;
  private lastSpokenAt = 0;
  private lastEventLineAt = 0;
  private lastPossessionTeam: "home" | "away" | null = null;
  private fifteenSecAnnounced = false;
  private kickoffAnnounced = false;
  private fulltimeAnnounced = false;

  public reset(): void {
    this.lastSpokenAt = 0;
    this.lastEventLineAt = 0;
    this.lastPossessionTeam = null;
    this.fifteenSecAnnounced = false;
    this.kickoffAnnounced = false;
    this.fulltimeAnnounced = false;
    this.cancelSpeech();
  }

  public setVoiceEnabled(enabled: boolean): void {
    this.voiceEnabled = enabled;
    if (!enabled) {
      this.cancelSpeech();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.cancelSpeech();
    }
  }

  public cancelSpeech(): void {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech synthesis errors
      }
    }
  }

  private speak(text: string, priority: "normal" | "high"): void {
    if (!this.voiceEnabled || this.muted) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    const now = performance.now();
    if (priority === "normal" && now - this.lastSpokenAt < 3200) {
      return;
    }

    try {
      if (priority === "high") {
        window.speechSynthesis.cancel();
      } else if (window.speechSynthesis.speaking) {
        return;
      }

      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = priority === "high" ? 1.12 : 1.05;
      utter.pitch = priority === "high" ? 1.1 : 1.0;
      utter.volume = 0.85;
      this.lastSpokenAt = now;
      window.speechSynthesis.speak(utter);
    } catch {
      // Safe fallback if browser blocks speechSynthesis
    }
  }

  private emit(
    text: string,
    tone: CommentaryLine["tone"],
    priority: "normal" | "high",
  ): CommentaryLine {
    this.lastEventLineAt = performance.now();
    this.speak(text, priority);
    return {
      id: this.nextId++,
      text,
      tone,
    };
  }

  public onKickoff(ctx: CommentaryContext): CommentaryLine | null {
    if (this.kickoffAnnounced) return null;
    this.kickoffAnnounced = true;
    const weatherDesc: Record<WeatherType, string> = {
      clear: "bright stadium sunshine",
      sunset: "a golden sunset sky",
      rain: "the floodlights in pouring rain",
      snow: "falling snow",
    };
    const text = pick([
      `Kickoff! ${ctx.homeName} takes on ${ctx.awayName} under ${weatherDesc[ctx.weather]}.`,
      `The whistle blows and we are underway — ${ctx.homeName} versus ${ctx.awayName}!`,
      `And the match begins! Both sides are looking sharp right from the opening touch.`,
    ]);
    return this.emit(text, "excited", "high");
  }

  public onRestartAfterGoal(ctx: CommentaryContext): CommentaryLine {
    const text = pick([
      `Back to the center spot — ${ctx.homeName} ${ctx.homeScore}, ${ctx.awayName} ${ctx.awayScore}.`,
      `Play resumes! Let us see how the response shapes up.`,
    ]);
    return this.emit(text, "neutral", "normal");
  }

  public onFinalFifteenSeconds(): CommentaryLine | null {
    if (this.fifteenSecAnnounced) return null;
    this.fifteenSecAnnounced = true;
    return this.emit(
      "Final 15 seconds on the clock! Every touch matters now!",
      "dramatic",
      "high",
    );
  }

  public onFullTime(ctx: CommentaryContext): CommentaryLine | null {
    if (this.fulltimeAnnounced) return null;
    this.fulltimeAnnounced = true;
    const winner = ctx.winnerName || "The winner";
    const text = pick([
      `Full time! ${winner} takes the win, ${ctx.homeScore} to ${ctx.awayScore}!`,
      `There is the final whistle! ${winner} celebrates a ${ctx.homeScore}–${ctx.awayScore} victory!`,
    ]);
    return this.emit(text, "goal", "high");
  }

  public onEvents(
    events: MatchEvent[],
    ctx: CommentaryContext,
  ): CommentaryLine | null {
    const now = performance.now();

    // Prioritize high-drama events first
    for (const ev of events) {
      if (ev.type === "goal") {
        const scorer =
          ev.scorerName || (ev.team === "home" ? ctx.homeName : ctx.awayName);
        const isTied = ctx.homeScore === ctx.awayScore;
        const text = isTied
          ? `GOAL! ${scorer} equalizes! All square at ${ctx.homeScore}–${ctx.awayScore}!`
          : pick([
              `GOAL! ${scorer} buries it into the net! ${ctx.homeScore}–${ctx.awayScore}!`,
              `What a finish by ${scorer}! The crowd goes wild!`,
              `Unstoppable strike from ${scorer}! That changes the scoreboard!`,
            ]);
        return this.emit(text, "goal", "high");
      }

      if (ev.type === "overtime") {
        return this.emit(
          "All tied at full time — Golden Goal Overtime! Next goal wins!",
          "dramatic",
          "high",
        );
      }

      if (ev.type === "post") {
        if (now - this.lastEventLineAt > 1200) {
          return this.emit(
            pick([
              "CLANG! Off the woodwork! Inches away from a goal!",
              "It rattles the goalpost and stays out! So close!",
            ]),
            "dramatic",
            "high",
          );
        }
      }
    }

    // Secondary action calls (rate-limited so commentary flows naturally)
    if (now - this.lastEventLineAt < 3400) {
      return null;
    }

    for (const ev of events) {
      if (ev.type === "kick") {
        const actor = ev.team === "home" ? ctx.homeName : ctx.awayName;
        const power = ev.power ?? 0.3;
        if (power >= 0.65) {
          return this.emit(
            pick([
              `Thunderous strike from ${actor}!`,
              `${actor} lets fly with a fierce shot!`,
              `Big power behind that kick by ${actor}!`,
            ]),
            "excited",
            "normal",
          );
        }
        if (ev.team && ev.team !== this.lastPossessionTeam) {
          this.lastPossessionTeam = ev.team;
          return this.emit(
            pick([
              `${actor} wins possession and pushes forward.`,
              `Quick footwork from ${actor} to take control.`,
              `${actor} threads a crisp touch into space.`,
            ]),
            "neutral",
            "normal",
          );
        }
      }

      if (ev.type === "wall" && (ev.power ?? 0) > 0.55) {
        return this.emit(
          pick([
            "Hard ricochet off the perimeter boards — play stays alive!",
            "The ball rockets off the side wall back into play!",
          ]),
          "neutral",
          "normal",
        );
      }
    }

    return null;
  }
}

export const commentaryEngine = new CommentaryEngine();
