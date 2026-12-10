import { Link } from "react-router-dom";

export default function Tools() {
  const tools = [
    {
      title: "Guides",
      description:
        "Helpful guides, mechanics, hunting information, and everything you need to know before starting your next hunt.",
      icon: "📖",
      path: "/guides",
    },
    {
      title: "Horde Hunter",
      description:
        "Find Pokémon hordes by region and season. Search for specific Pokémon or routes and discover where to hunt.",
      icon: "🎯",
      path: "/horde-hunter",
    },
    {
      title: "Shunt Machine",
      description:
        "Can't decide what to hunt next? Let SAGE choose a random shuntable Pokémon for you.",
      icon: "🎰",
      path: "/shunt-machine",
    },
    {
      title: "Altering Cave",
      description:
        "View the current Pokémon rotation in Altering Cave, including singles, rare encounters, and hordes.",
      icon: "🪨",
      path: "/altering-cave",
    },
  ];

  return (
    <div className="tools-page">
      <div className="tools-header">
        <div className="tools-icon">🛠️</div>

        <h1>TOOLS</h1>

        <p>
          Everything you need to help plan your next shiny hunt.
        </p>
      </div>

      <div className="tools-grid">
        {tools.map((tool) => (
          <Link
            key={tool.path}
            to={tool.path}
            className="tool-card"
          >
            <div className="tool-card-top">
              <div className="tool-icon">
                {tool.icon}
              </div>

              <div className="tool-arrow">
                →
              </div>
            </div>

            <div className="tool-content">
              <h2>{tool.title}</h2>

              <p>{tool.description}</p>
            </div>

            <div className="tool-open">
              OPEN TOOL
              <span>→</span>
            </div>
          </Link>
        ))}
      </div>

      <style>{`

        .tools-page {
          width: 100%;
          max-width: 1100px;
          margin: 0 auto;
          padding: 40px 25px 90px;
          color: #eff8ef;
        }

        /* =========================
           HEADER
        ========================= */

        .tools-header {
          text-align: center;
          margin-bottom: 45px;
        }

        .tools-icon {
          font-size: 38px;
          margin-bottom: 8px;
        }

        .tools-header h1 {
          margin: 0;
          font-size: 46px;
          font-weight: 950;
          letter-spacing: 4px;
          color: #eff8ef;

          text-shadow:
            0 0 20px
            rgba(105, 190, 105, 0.22);
        }

        .tools-header p {
          margin: 10px 0 0;
          color: #9bb79d;
          font-size: 15px;
        }

        /* =========================
           GRID
        ========================= */

        .tools-grid {
          display: grid;

          grid-template-columns:
            repeat(2, minmax(0, 1fr));

          gap: 20px;

          max-width: 1000px;

          margin: 0 auto;
        }

        /* =========================
           CARD
        ========================= */

        .tool-card {
          position: relative;

          display: flex;
          flex-direction: column;

          min-height: 265px;

          padding: 27px;

          overflow: hidden;

          text-decoration: none;

          border:
            1px solid
            rgba(91, 151, 89, 0.38);

          border-radius: 20px;

          background:
            linear-gradient(
              145deg,
              rgba(7, 38, 20, 0.96),
              rgba(3, 25, 14, 0.98)
            );

          box-shadow:
            0 12px 35px
            rgba(0, 0, 0, 0.18);

          transition:
            transform 0.18s ease,
            border-color 0.18s ease,
            box-shadow 0.18s ease,
            background 0.18s ease;
        }

        .tool-card::before {
          content: "";

          position: absolute;

          top: -80px;
          right: -80px;

          width: 190px;
          height: 190px;

          border-radius: 50%;

          background:
            rgba(83, 185, 87, 0.09);

          filter: blur(25px);

          pointer-events: none;
        }

        .tool-card:hover {
          transform:
            translateY(-5px);

          border-color:
            rgba(117, 205, 113, 0.72);

          background:
            linear-gradient(
              145deg,
              rgba(9, 53, 27, 0.98),
              rgba(3, 29, 16, 0.99)
            );

          box-shadow:
            0 18px 45px
            rgba(0, 0, 0, 0.28),
            0 0 30px
            rgba(87, 190, 88, 0.12);
        }

        /* =========================
           TOP
        ========================= */

        .tool-card-top {
          display: flex;

          justify-content:
            space-between;

          align-items:
            flex-start;
        }

        .tool-icon {
          display: flex;

          justify-content:
            center;

          align-items:
            center;

          width: 62px;
          height: 62px;

          border:
            1px solid
            rgba(108, 173, 103, 0.38);

          border-radius: 15px;

          background:
            rgba(35, 104, 47, 0.24);

          font-size: 31px;

          box-shadow:
            inset 0 0 18px
            rgba(94, 180, 91, 0.07);
        }

        .tool-arrow {
          color: #8fc78d;

          font-size: 25px;

          transition:
            transform 0.18s ease,
            color 0.18s ease;
        }

        .tool-card:hover
        .tool-arrow {
          color: #c1efb9;

          transform:
            translateX(4px);
        }

        /* =========================
           CONTENT
        ========================= */

        .tool-content {
          flex: 1;

          padding-top: 22px;
        }

        .tool-content h2 {
          margin: 0 0 9px;

          color: #edf7ec;

          font-size: 24px;
          font-weight: 900;

          letter-spacing: 0.5px;
        }

        .tool-content p {
          max-width: 520px;

          margin: 0;

          color: #a0b99e;

          font-size: 13px;

          line-height: 1.65;
        }

        /* =========================
           OPEN BUTTON
        ========================= */

        .tool-open {
          display: flex;

          align-items: center;

          gap: 8px;

          margin-top: 22px;

          color: #9cdb91;

          font-size: 11px;
          font-weight: 950;

          letter-spacing: 1.5px;
        }

        .tool-open span {
          font-size: 15px;

          transition:
            transform 0.18s ease;
        }

        .tool-card:hover
        .tool-open span {
          transform:
            translateX(4px);
        }

        /* =========================
           DESKTOP GRID
        ========================= */

        /*
         * With four tools, use a normal
         * 2 x 2 grid.
         */
        .tool-card:last-child {
          grid-column: auto;

          width: auto;

          justify-self: stretch;
        }

        /* =========================
           MOBILE
        ========================= */

        @media (max-width: 700px) {

          .tools-page {
            padding:
              28px 14px 60px;
          }

          .tools-header {
            margin-bottom: 30px;
          }

          .tools-header h1 {
            font-size: 35px;

            letter-spacing: 3px;
          }

          .tools-header p {
            font-size: 13px;

            line-height: 1.5;
          }

          .tools-grid {
            grid-template-columns: 1fr;

            gap: 14px;
          }

          .tool-card {
            min-height: 235px;

            padding: 22px;
          }

          .tool-card:last-child {
            grid-column: auto;

            width: 100%;

            justify-self: stretch;
          }

          .tool-content h2 {
            font-size: 21px;
          }

          .tool-content p {
            font-size: 12px;
          }

        }

      `}</style>
    </div>
  );
}