import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import HomeTicker from "../components/HomeTicker";
import SeasonalEffect from "../components/SeasonalEffect";

type GameTime = {
  hours: number;
  minutes: number;
  seconds: number;
};

type Season =
  | "Spring"
  | "Summer"
  | "Autumn"
  | "Winter";

type SeasonInfo = {
  name: Season;
  icon: string;
};

function getPokeMMOTime(): GameTime {
  const now = new Date();

  /*
   * PokeMMO uses a 24-hour in-game cycle
   * that completes every 6 real-world hours.
   *
   * 1 real second = 4 in-game seconds.
   */
  const gameDayMilliseconds =
    24 * 60 * 60 * 1000;

  const gameMilliseconds =
    (now.getTime() * 4) %
    gameDayMilliseconds;

  const hours = Math.floor(
    gameMilliseconds /
      (60 * 60 * 1000)
  );

  const minutes = Math.floor(
    (gameMilliseconds %
      (60 * 60 * 1000)) /
      (60 * 1000)
  );

  const seconds = Math.floor(
    (gameMilliseconds %
      (60 * 1000)) /
      1000
  );

  return {
    hours,
    minutes,
    seconds,
  };
}

/* =========================================
   POKEMMO SEASON
========================================= */

function getPokeMMOSeason(): SeasonInfo {
  const month = new Date().getMonth() + 1;

  switch (month) {
    case 1:
    case 5:
    case 9:
      return { name: "Spring", icon: "🌸" };
    case 2:
    case 6:
    case 10:
      return { name: "Summer", icon: "☀️" };
    case 3:
    case 7:
    case 11:
      return { name: "Autumn", icon: "🍁" };
    case 4:
    case 8:
    case 12:
    default:
      return { name: "Winter", icon: "❄️" };
  }
}

export default function Home() {
  const [memberCount, setMemberCount] =
    useState(0);

  const [shinyCount, setShinyCount] =
    useState(0);

  const [gameTime, setGameTime] =
    useState<GameTime>(() =>
      getPokeMMOTime()
    );

  const [topHunter, setTopHunter] =
    useState({
      name: "None",
      count: 0,
    });

  const [welcome, setWelcome] =
    useState({
      title: "",
      message: "",
    });

  const [season, setSeason] =
    useState<SeasonInfo>(() =>
      getPokeMMOSeason()
    );

  /* =========================================
     CURRENT POKEMMO ROAMING LEGENDARIES
  ========================================= */

  const legendaryRotation = [
    { kanto: { name: "Zapdos", id: 145 }, johto: { name: "Entei", id: 244 } },
    { kanto: { name: "Moltres", id: 146 }, johto: { name: "Suicune", id: 245 } },
    { kanto: { name: "Articuno", id: 144 }, johto: { name: "Raikou", id: 243 } },
  ];

  const getLegendaryGif = (id: number): string =>
    `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${id}.gif`;

  const [rotationDate, setRotationDate] = useState(() => new Date());

  useEffect(() => {
    // Refresh the month check periodically so an open homepage updates
    // when the calendar month changes, without requiring a page reload.
    const timer = window.setInterval(() => {
      setRotationDate(new Date());
    }, 60 * 60 * 1000);

    return () => window.clearInterval(timer);
  }, []);

  const currentLegendaries =
    legendaryRotation[rotationDate.getMonth() % 3];

  const currentRotationMonth = rotationDate.toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });

  /* =========================================
     SEASON CONTROL
  ========================================= */

  useEffect(() => {
    let active = true;

    async function loadSeasonOverride() {
      const { data } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "season_override")
        .maybeSingle();

      if (!active) return;

      const override = typeof data?.value === "string"
        ? data.value as Season
        : null;

      if (["Spring", "Summer", "Autumn", "Winter"].includes(override ?? "")) {
        const icons: Record<Season, string> = {
          Spring: "🌸",
          Summer: "☀️",
          Autumn: "🍁",
          Winter: "❄️",
        };
        setSeason({ name: override as Season, icon: icons[override as Season] });
      } else {
        setSeason(getPokeMMOSeason());
      }
    }

    loadSeasonOverride();
    const timer = window.setInterval(loadSeasonOverride, 60000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  /* =========================================
     LIVE POKEMMO TIME
  ========================================= */

  useEffect(() => {
    const updateGameTime = () => {
      setGameTime(
        getPokeMMOTime()
      );
    };

    updateGameTime();

    const timer =
      window.setInterval(
        updateGameTime,
        1000
      );

    return () => {
      window.clearInterval(
        timer
      );
    };
  }, []);

  /* =========================================
     LOAD STATS
  ========================================= */

  useEffect(() => {
    loadStats();

    const refreshTimer =
      window.setInterval(
        loadStats,
        30000
      );

    return () => {
      window.clearInterval(
        refreshTimer
      );
    };
  }, []);

  async function loadStats() {
    try {
      /* ===============================
         MEMBER COUNT
      ================================ */

      const {
        count: members,
        error: membersError,
      } = await supabase
        .from("profiles")
        .select("*", {
          count: "exact",
          head: true,
        });

      if (membersError) {
        throw membersError;
      }

      setMemberCount(
        members ?? 0
      );

      /* ===============================
         SHINY COUNT
      ================================ */

      const {
        count: shinies,
        error: shiniesError,
      } = await supabase
        .from("shiny_catches")
        .select("*", {
          count: "exact",
          head: true,
        });

      if (shiniesError) {
        throw shiniesError;
      }

      setShinyCount(
        shinies ?? 0
      );

      /* ===============================
         TOP SHINY TRAINER
      ================================ */

      const {
        data: catches,
        error: catchesError,
      } = await supabase
        .from("shiny_catches")
        .select(`
          profile_id,
          profiles (
            nickname
          )
        `);

      if (catchesError) {
        throw catchesError;
      }

      const totals: Record<
        string,
        number
      > = {};

      catches?.forEach(
        (entry: any) => {
          const name =
            entry.profiles?.nickname ??
            "Unknown";

          totals[name] =
            (totals[name] ?? 0) +
            1;
        }
      );

      const leader =
        Object.entries(totals)
          .sort(
            (a, b) =>
              b[1] - a[1]
          )[0];

      if (leader) {
        setTopHunter({
          name: leader[0],
          count: leader[1],
        });
      } else {
        setTopHunter({
          name: "None",
          count: 0,
        });
      }
    } catch (error) {
      console.error(
        "Failed to load home stats:",
        error
      );
    }
  }

  /* =========================================
     LOAD WELCOME MESSAGE
  ========================================= */

  useEffect(() => {
    loadWelcome();
  }, []);

  async function loadWelcome() {
    const {
      data,
      error,
    } = await supabase
      .from("homepage_message")
      .select("*")
      .single();

    if (error) {
      console.error(
        "Failed to load welcome message:",
        error
      );

      return;
    }

    if (data) {
      setWelcome({
        title:
          data.title ?? "",
        message:
          data.message ?? "",
      });
    }
  }

  /* =========================================
     FORMAT GAME TIME
  ========================================= */

  const formattedGameTime =
    `${String(
      gameTime.hours
    ).padStart(
      2,
      "0"
    )}:${String(
      gameTime.minutes
    ).padStart(
      2,
      "0"
    )}:${String(
      gameTime.seconds
    ).padStart(
      2,
      "0"
    )}`;

  /* =========================================
     DETERMINE GAME PERIOD
  ========================================= */

  let gamePeriod:
    | "🌅 Morning"
    | "☀️ Day"
    | "🌙 Night" =
    "🌙 Night";

  if (
    gameTime.hours >= 4 &&
    gameTime.hours < 11
  ) {
    gamePeriod =
      "🌅 Morning";
  } else if (
    gameTime.hours >= 11 &&
    gameTime.hours < 21
  ) {
    gamePeriod =
      "☀️ Day";
  }

  /* =========================================
     HOME
  ========================================= */

  return (
    <div className="home-page">

      {/* =====================================
          SEASONAL ENTRANCE EFFECT
      ====================================== */}

      <SeasonalEffect
        season={season.name}
      />

      {/* =====================================
          WELCOME
      ====================================== */}

<div className="welcome-card">
  <h2>{welcome.title}</h2>

  <div
    className="welcome-message"
    dangerouslySetInnerHTML={{
      __html: welcome.message,
    }}
  />
</div>

      {/* =====================================
          HOME TICKER
      ====================================== */}

      <HomeTicker />


      {/* =====================================
          CURRENT ROAMING LEGENDARIES
      ====================================== */}

      <section className="current-legendaries" aria-label="Current PokeMMO roaming legendaries">
        <div className="current-legendaries-heading">
          <p className="current-legendaries-eyebrow">PokeMMO Monthly Rotation</p>
          <h2>Current Roaming Legendaries</h2>
          <span>{currentRotationMonth}</span>
        </div>

        <div className="current-legendaries-grid">
          <article className="current-legendary-card">
            <div className="current-legendary-region">Kanto · Legendary Bird</div>
            <img
              src={getLegendaryGif(currentLegendaries.kanto.id)}
              alt={currentLegendaries.kanto.name}
              loading="lazy"
            />
            <h3>{currentLegendaries.kanto.name}</h3>
            <p>Roaming in Kanto</p>
          </article>

          <article className="current-legendary-card">
            <div className="current-legendary-region">Johto · Legendary Beast</div>
            <img
              src={getLegendaryGif(currentLegendaries.johto.id)}
              alt={currentLegendaries.johto.name}
              loading="lazy"
            />
            <h3>{currentLegendaries.johto.name}</h3>
            <p>Roaming in Johto</p>
          </article>
        </div>

        <style>{`
          .current-legendaries {
            width: min(100% - 32px, 1100px);
            margin: 24px auto;
            padding: 22px;
            border: 1px solid rgba(116, 210, 125, 0.34);
            border-radius: 18px;
            background:
              radial-gradient(ellipse at 50% 0%, rgba(57, 139, 66, 0.10), transparent 68%),
              linear-gradient(135deg, rgba(3, 31, 20, 0.48), rgba(5, 49, 30, 0.38));
            backdrop-filter: blur(3px);
            -webkit-backdrop-filter: blur(3px);
            box-shadow: 0 8px 28px rgba(0, 0, 0, 0.2), inset 0 0 24px rgba(77, 190, 91, 0.05);
          }
          .current-legendaries-heading {
            text-align: center;
            margin-bottom: 18px;
          }
          .current-legendaries-eyebrow {
            margin: 0 0 5px;
            color: #a9e9a9;
            font-size: 0.72rem;
            font-weight: 800;
            letter-spacing: 0.2em;
            text-transform: uppercase;
          }
          .current-legendaries-heading h2 {
            margin: 0;
            color: #efffeb;
            font-size: clamp(1.25rem, 2.6vw, 1.8rem);
            font-weight: 900;
          }
          .current-legendaries-heading > span {
            display: inline-block;
            margin-top: 5px;
            color: rgba(225, 245, 224, 0.7);
            font-size: 0.86rem;
          }
          .current-legendaries-grid {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 16px;
          }
          .current-legendary-card {
            min-width: 0;
            padding: 12px 16px;
            text-align: center;
            border: 1px solid rgba(116, 210, 125, 0.22);
            border-radius: 14px;
            background: rgba(1, 20, 13, 0.20);
            backdrop-filter: blur(2px);
            -webkit-backdrop-filter: blur(2px);
          }
          .current-legendary-region {
            color: #b9e9b5;
            font-size: 0.78rem;
            font-weight: 800;
            letter-spacing: 0.1em;
            text-transform: uppercase;
          }
          .current-legendary-card img {
            display: block;
            width: clamp(76px, 8vw, 96px);
            height: clamp(76px, 8vw, 96px);
            object-fit: contain;
            image-rendering: pixelated;
            margin: 5px auto 0;
            filter: drop-shadow(0 0 12px rgba(126, 255, 143, 0.22));
          }
          .current-legendary-card h3 {
            margin: 2px 0 3px;
            color: #f1ffe9;
            font-size: clamp(1.1rem, 2vw, 1.45rem);
            font-weight: 900;
          }
          .current-legendary-card p {
            margin: 0;
            color: rgba(225, 245, 224, 0.72);
            font-size: 0.85rem;
          }
          @media (max-width: 520px) {
            .current-legendaries { padding: 16px 12px; }
            .current-legendaries-grid { gap: 10px; }
            .current-legendary-card { padding: 10px 7px; }
            .current-legendary-card img {
              width: 72px;
              height: 72px;
            }
            .current-legendary-region { font-size: 0.64rem; letter-spacing: 0.05em; }
          }
        `}</style>
      </section>

      {/* =====================================
          STATS
      ====================================== */}

      <div className="stats">

        {/* MEMBERS */}

        <div className="card">
          <h2>
            Members
          </h2>

          <span>
            {memberCount}
          </span>
        </div>

        {/* IN-GAME TIME */}

        <div className="card game-time-card">
          <h2>
            In-Game Time
          </h2>

          <span className="game-time">
            {formattedGameTime}
          </span>

          <div className="game-period">
            {gamePeriod}
          </div>

          <div className="game-season">
            {season.icon} {season.name}
          </div>
        </div>

        {/* TEAM SHINIES */}

        <div className="card">
          <h2>
            Team Shinies
          </h2>

          <span>
            {shinyCount}
          </span>
        </div>

        {/* TOP SHINY TRAINER */}

        <div className="card">
          <h2>
            Top Shiny Trainer
          </h2>

          <div className="leader-name">
            {topHunter.name}
          </div>

          <div className="leader-count">
            {topHunter.count} Shinies
          </div>
        </div>

      </div>

    </div>
  );
}