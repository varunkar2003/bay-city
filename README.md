<div align="center">

# Bay City

**An open-world city that runs in your browser.** Steal a car, outrun the police, follow the story, or share the streets with friends.

<img src="docs/clip.webp" width="720" alt="Driving a red sports car, a speedboat at sea and a walk through the city">

![three.js](https://img.shields.io/badge/three.js-WebGL2-000?logo=threedotjs)
![Rapier](https://img.shields.io/badge/physics-Rapier-b7410e)
![Blender](https://img.shields.io/badge/models-Blender-e87d0d?logo=blender&logoColor=white)
![Cloudflare Workers](https://img.shields.io/badge/online-Cloudflare-f38020?logo=cloudflare&logoColor=white)
![MIT licence](https://img.shields.io/badge/code-MIT-2ea44f)

</div>

## Play it

You need [Node.js 22 or newer](https://nodejs.org) and a desktop browser such as Chrome or Edge.

```sh
git clone https://github.com/varunkar2003/bay-city.git
cd bay-city
npm start
```

The first start downloads what it needs, builds the game and opens it in your browser. After that it starts straight away.

No terminal? Choose **Code → Download ZIP** above, unzip it, then double-click `play.bat` on Windows. On macOS or Linux, run `sh play.sh`.

If it feels slow, pick **Low** graphics in the menu. It was built on a laptop with integrated graphics, so a gaming PC isn't needed.

## What's in the city

| | |
|---|---|
| ![A red sports car on a city street](docs/drive.jpg) **Drive** cars, motorbikes and boats that dent, smoke and explode. | ![Driving away from the police](docs/chase.jpg) **Get chased** by patrol cars, officers on foot, roadblocks and a helicopter. |
| ![A story scene with Mara Finch](docs/story.jpg) **Follow the story** through seven linked chapters, plus six side missions. | ![Inside the bar](docs/bar.jpg) **Go inside** the bar, diner, corner stores, clothes shop, gun shop and your safehouse. |
| ![A speedboat at sea](docs/boat.jpg) **Explore** the beach, pier, highway, airport and open sea. | ![A pavement with shops and a mission marker](docs/street.jpg) **Watch the city** change with the time of day, traffic and people. |

**Make friends.** Walk up to people and talk. If you get on, you swap numbers, and they will walk, ride, dance and sit on a bench with you.

Money, clothes, cars, weapons, friends and story progress are saved in your browser. Use **Settings** in the menu to export them to a file and import them in another browser.

## Controls

| Key | On foot | In a vehicle |
|---|---|---|
| `W` `A` `S` `D` | Walk | Drive |
| Mouse | Look, hold right to aim, left to punch or shoot | Look around |
| `F` | Get in | Get out |
| `Shift` / `Space` | Sprint / jump | Handbrake (`Space`): tap it while steering to start a slide, keep steering in to hold it |
| `E` / `G` | Use a marker, talk to someone / go inside | |
| `P` | Phone: friends, taxi, your cars | Phone |
| `1`–`4`, `R`, `C` | Weapon, reload, crouch | |
| `Q` / `H` | | Radio / horn |
| `Z` | Eat a snack you carry | Eat a snack you carry |
| `U` | | Hold to put a stuck car back on the road |
| `M` / `V` | Map / camera | Map / camera |
| `T` / `B` / `N` | Skip time / rain / mute | Skip time / rain / mute |

Volume, mouse sensitivity and every letter key above, plus sprint and jump, can be changed under **Settings** in the menu. Xbox and PlayStation controllers are supported too. The yellow marker starts the story. Click anywhere on the big map to set a waypoint and get a route to it.

## Play with friends

Everyone who enters the same room code meets in the same city. Traffic, pedestrians and police are separate for each player. Whoever has been in the room longest sets its time and weather.

**Try it on your own computer:**

```sh
npm install
npm run online
```

Open http://localhost:8787 in two windows and enter the same room code in both.

**Put it on the internet** with a free [Cloudflare](https://dash.cloudflare.com/sign-up) account:

```sh
npx wrangler login
npm run deploy
```

It prints your own link. Send that and a room code to your friends. The free plan has daily limits that suit a group of friends, not a crowd.

## Make it your own

```sh
npm install
npm run dev     # reloads as you edit
npm test        # plays the game by script, needs Google Chrome
npm test story  # only the tests whose name starts with "story"
```

| Folder | What's there |
|---|---|
| `src/` | The game. Start with `main.js`; `layout.js` shapes the map, `story.js` holds the chapters |
| `server/` | The online room server, one small Cloudflare Worker |
| `public/assets/` | Models, textures and sounds |
| `tools/blender/` | Python scripts that generate the models in Blender |
| `tests/` | Scripts that drive, fight, shop and finish the story |

On a machine without a graphics card, set `SOFTWARE=1` before `npm test`. Set `CHROME` to a file path to use another Chromium browser.

New models (`.glb`) and textures (`.jpg` in `public/assets/tex`) must go through `node tools/compress.mjs`, which replaces them with much smaller versions the game can load. Run it after exporting from Blender.

To add a story chapter, add an entry to `CHAPTERS` in `src/story.js`. Each one is a list of steps, such as a scene, a place to drive to or a car to take.

## Credits

The code is under the [MIT licence](LICENSE). Some models, textures and sounds come from other people and keep their own licences, listed in [CREDITS.md](CREDITS.md). Keep that file if you share your own version.
