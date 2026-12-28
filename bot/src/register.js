// One-time: publish the bot's slash commands to Discord. Run from your laptop:
//
//   DISCORD_APP_ID=... DISCORD_BOT_TOKEN=... DISCORD_GUILD_ID=... node src/register.js
//
// With DISCORD_GUILD_ID set, the commands register for that one server and appear
// instantly (best for setup + iteration). Without it, they register globally and can
// take up to ~1h to propagate. Re-run any time you change the command list below.

import { MAX_ACCOUNTS_PER_PERSON } from "../../src/roster.mjs";

import { options, titleCase } from "../../src/fleet.mjs";
import { orbitCommand } from "./orbit.js";

const APP = process.env.DISCORD_APP_ID;
const TOKEN = process.env.DISCORD_BOT_TOKEN;
const GUILD = process.env.DISCORD_GUILD_ID;

if (!APP || !TOKEN) {
  console.error("Set DISCORD_APP_ID and DISCORD_BOT_TOKEN (and optionally DISCORD_GUILD_ID).");
  process.exit(1);
}

// Discord option types: 3 = STRING, 6 = USER.
const linkOption = { name: "link", description: "Paste your public TopstepX Stats share link, or leave blank for instructions", type: 3, required: false };

const commands = [
  orbitCommand,
  {
    name: "ship", description: "Customize your AlgoShip or view its current design",
    options: [
      { name: "slot", type: 4, min_value: 1, max_value: MAX_ACCOUNTS_PER_PERSON, description: "Your account number on the board (1, 2 or 3)" },
      ...Object.entries(options).map(([name, choices]) => ({
        name, type: 3,
        description: ({ hull: "AlgoShip class", underbelly: "Lower hull and armor finish", canopy: "Cockpit glass tint", lights: "Running lights on the hull and wings" })[name] ?? titleCase(name) + " color",
        choices: Object.keys(choices).map(value => ({name: titleCase(value), value}))
      }))
    ]
  },
  { name: "join", description: `Enter up to ${MAX_ACCOUNTS_PER_PERSON} accounts. From Monday close, only accounts with zero trades this week can enter.`, options: [linkOption] },
  {
    name: "link",
    description: "Swap an untraded account. From Monday close, the new account must also have zero trades this week.",
    options: [
      { name: "link", description: "The new TopstepX share link", type: 3, required: true },
      { name: "replace", description: "The account it replaces, if you have more than one", type: 3, required: false }
    ]
  },
  { name: "mylink", description: "Show the accounts you're tracked on" },
  {
    name: "leave",
    description: "Remove yourself from the leaderboard, or just one of your accounts",
    options: [{ name: "link", description: "Drop only this account (traded ones only before the open)", type: 3, required: false }]
  },
  { name: "leaderboard", description: "Get the link to the live leaderboard" },
  // Organizer commands are visible to everyone: `default_member_permissions: "0"` would
  // hide them from all non-Administrators, and the organizers are listed in ADMIN_IDS,
  // not necessarily server admins. Access is enforced in the Worker (which is the real
  // boundary anyway); anyone else who tries gets a private ⛔ refusal.
  {
    name: "remove",
    description: "(Organizer) Remove someone from the leaderboard",
    options: [{ name: "user", description: "The competitor to remove", type: 6, required: true }]
  },
  {
    name: "announce",
    description: "(Organizer) Post the current champion to the announcements channel"
  }
];

const endpoint = GUILD
  ? `https://discord.com/api/v10/applications/${APP}/guilds/${GUILD}/commands`
  : `https://discord.com/api/v10/applications/${APP}/commands`;

const orbitOnly = process.argv.includes("--orbit-only");
const res = await fetch(endpoint, {
  method: orbitOnly ? "POST" : "PUT", // POST upserts one command without replacing its siblings.
  headers: { authorization: `Bot ${TOKEN}`, "content-type": "application/json" },
  body: JSON.stringify(orbitOnly ? orbitCommand : commands)
});

const body = await res.text();
if (res.ok) {
  console.log(`✓ Registered ${orbitOnly ? "/orbit" : commands.length + " commands"} ${GUILD ? `to guild ${GUILD} (instant)` : "globally (may take ~1h)"}.`);
} else {
  console.error(`✗ Failed (${res.status}): ${body}`);
  process.exit(1);
}
