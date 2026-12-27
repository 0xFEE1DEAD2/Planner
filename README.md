# Planner

A private planner website that you run yourself, on your own computer or on a small server. Your entries stay on your machine and sync between your devices.

- Year, month and week views, with tasks, repeating events, notes and habits
- Goals for each quarter, and a "detox" page for swapping bad habits for better ones
- Meal plans for a week or a month, built around your body, goal and diet, with calories, protein, carbs, fat and fibre counted, and a shopping list
- Exercise programs made for your goal and equipment, or your own, with a log of every set and a hint when to add weight
- A front page with a live sky: the sun, moon and weather over your city as they are right now
- Public holidays, daylight hours and current weather for 17 countries
- Light and dark mode, and a layout for phones
- Separate accounts, so family or friends can have their own planner
- Covers 2027 to 2036

It needs only [Node.js](https://nodejs.org/) or Docker. There are no other packages to install.

![The year view: the sky over London in the evening with the current weather, above a colourful hill shaped like the year's daylight](docs/screenshots/year.png)

## Screenshots

| Month | Week, in dark mode |
|---|---|
| ![Month view with a calendar and the tasks for one day](docs/screenshots/month.png) | ![Week view in dark mode with a list of tasks for each day](docs/screenshots/week-dark.png) |

| Goals | Detox |
|---|---|
| ![Goals for each quarter of the year, some ticked off](docs/screenshots/goals.png) | ![Habit swaps with a calendar showing the days they were done](docs/screenshots/detox.png) |

| Meals | Daily targets |
|---|---|
| ![Meals for one day with calories, protein, carbs, fat and fibre against their targets, and a table for the week](docs/screenshots/meals.png) | ![Daily calories, protein, carbs, fat and fibre worked out from age, height, weight and activity](docs/screenshots/meals-targets.png) |

| Shopping list | Exercise |
|---|---|
| ![Shopping list for a week, grouped by kind of food, with some things ticked off](docs/screenshots/meals-shopping.png) | ![A workout with sets, repetitions and weights to tick off, a suggestion for more weight, and the week beside it](docs/screenshots/exercise.png) |

| Exercise program | Exercise progress |
|---|---|
| ![A program with three workouts, and the start date, length and workout days for putting it on the calendar](docs/screenshots/exercise-program.png) | ![Workout totals, and a chart and history for the dumbbell bench press](docs/screenshots/exercise-progress.png) |

**On a phone:**

<p>
  <img src="docs/screenshots/phone-year.png" width="32%" alt="Year view on a phone, with daylight and weather">
  <img src="docs/screenshots/phone-month-dark.png" width="32%" alt="Month view on a phone in dark mode">
  <img src="docs/screenshots/phone-detox.png" width="32%" alt="Detox view on a phone">
</p>
<p>
  <img src="docs/screenshots/phone-meals.png" width="32%" alt="Meals for one day on a phone, with the bar for switching pages at the bottom">
  <img src="docs/screenshots/phone-exercise.png" width="32%" alt="A workout on a phone">
</p>

The entries in these pictures are made up.

## Which installation is right for me?

| I want to | Use |
|---|---|
| Try it, or use it on one computer | [Install with Node.js](#install-with-nodejs) (Windows, macOS, Linux) |
| Keep it running all the time on a server, NAS or Raspberry Pi | [Install with Docker](#install-with-docker) |
| Reach it from my phone or away from home | Either one, then [Put it online](#put-it-online) |

## Install with Node.js

### 1. Install Node.js

You need version 22.13 or newer. The current LTS version is a good choice.

- **Windows and macOS:** download the installer from [nodejs.org](https://nodejs.org/) and run it.
- **Linux:** use your package manager, or follow the instructions on [nodejs.org](https://nodejs.org/en/download). Some distributions ship an older version, so check it.

Open a terminal (on Windows: **PowerShell**, from the Start menu) and check the version:

```
node --version
```

### 2. Download the planner

With [Git](https://git-scm.com/):

```
git clone https://github.com/0xFEE1DEAD2/planner.git
cd planner
```

Without Git: choose **Code > Download ZIP** at the top of the GitHub page, unpack it, and use `cd` to go into the unpacked folder (the one that contains `README.md`).

### 3. Create your login

Run these in the planner folder. Replace `yourname` with the name you want. The password needs at least 12 characters, and nothing appears while you type it.

**Windows (PowerShell):**

```powershell
$env:DATA_DIR = "$PWD\data"
node app/server.js user yourname
```

**macOS and Linux:**

```bash
export DATA_DIR="$PWD/data"
node app/server.js user yourname
```

The first login ever created is the **admin**, who can delete accounts and decide whether other people can register.

### 4. Start it

In the same window:

```
node app/server.js
```

When it says "Planner is listening on port 8027", open <http://localhost:8027> and sign in.

A warning that SQLite is experimental is normal. The planner runs until you press `Ctrl+C` or close the window.

**Next time,** open a terminal in the planner folder, set `DATA_DIR` again (the first line in step 3), and run `node app/server.js`.

> **Note:** run this way, only this computer can open the planner. To let other devices on your network in, set `LISTEN` to `0.0.0.0` the same way as `DATA_DIR`, then open `http://` followed by your computer's address and `:8027`. Passwords cross your network unencrypted that way, so do this only on a network you trust.

## Install with Docker

Docker restarts the planner by itself after a crash or reboot.

### 1. Install Docker

- **Windows and macOS:** [Docker Desktop](https://docs.docker.com/get-started/get-docker/)
- **Linux:** [Docker Engine](https://docs.docker.com/engine/install/) with the Compose plugin. If you get a "permission denied" error, put `sudo` in front of the `docker` commands below.

### 2. Download the planner

The same as [step 2 above](#2-download-the-planner).

### 3. Choose the setup

If you plan to use a Cloudflare Tunnel that runs in Docker, skip this step and follow [Cloudflare Tunnel](#cloudflare-tunnel) first.

Otherwise, run this in the planner folder. It works on Windows, macOS and Linux:

```
cp .env.local.example .env
```

This tells Docker to use `compose.local.yaml`, which needs no tunnel.

### 4. Linux only: allow it to save

The container runs as user number 1000 instead of root, so that user must own the `data` folder:

```bash
sudo chown -R 1000:1000 data
```

### 5. Start it and create your login

Replace `yourname` with the name you want. The password needs at least 12 characters, and nothing appears while you type it.

```
docker compose up -d
docker compose exec planner node /app/server.js user yourname
```

Open <http://localhost:8027> on the same machine and sign in. The first login ever created is the **admin**, who can delete accounts and decide whether other people can register.

For safety, the port is reachable only from the machine itself. To use the planner from other devices, continue below.

## Put it online

Always use HTTPS when the planner is reachable from the internet. Without it, passwords travel unencrypted. Don't forward port 8027 on your router.

Once it is online, **anyone who can open the address can create an account.** If you don't want that, turn off "Let people create an account" in **Settings** first.

### Cloudflare Tunnel

This works without opening any ports on your router. You need a domain on Cloudflare and a [tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/) that is already running.

**If `cloudflared` runs in Docker,** both containers must share a network:

1. Find the network it uses. If your container isn't called `cloudflared`, look up its name with `docker ps`.

   ```
   docker inspect cloudflared --format "{{json .NetworkSettings.Networks}}"
   ```

   The network's name is the first word in quotes. If it is `host`, do [step 3](#3-choose-the-setup) above instead, and use `http://localhost:8027` as the address below.

2. Create a file called `.env` next to `compose.yaml`, containing this line with your network's name:

   ```
   TUNNEL_NETWORK=your-network-name
   ```

3. Continue with [step 4](#4-linux-only-allow-it-to-save) of the Docker installation.

**Then connect your domain.** In the Cloudflare dashboard, open your tunnel, add a public hostname (also called a published application) and set:

| Setting | Value |
|---|---|
| Subdomain and domain | For example `planner` and `example.com` |
| Service type | `HTTP` |
| URL, if `cloudflared` runs in Docker | `planner:8027` |
| URL, if `cloudflared` runs directly on the same machine | `localhost:8027` |

Finally, turn on **Always Use HTTPS** for your domain, under SSL/TLS > Edge Certificates.

### Your own reverse proxy

If you already run a proxy such as Caddy, nginx or Traefik, point it at `http://localhost:8027`. It must:

- keep the original `Host` header, or signing in fails with "wrong origin"
- set `X-Forwarded-Proto` to `https`, so the sign-in cookie is only sent over HTTPS
- set `CF-Connecting-IP` to the visitor's address, **replacing any value the visitor sent**. The planner uses it to limit password guesses, and without this anyone can get around the limit

With [Caddy](https://caddyserver.com/), which also gets the HTTPS certificate for you:

```
planner.example.com {
	reverse_proxy localhost:8027 {
		header_up CF-Connecting-IP {remote_host}
	}
}
```

### Add it to your phone

Open your planner's address in the phone's browser and choose **Add to Home screen**. It is in Chrome's menu on Android and in Safari's share menu on iPhone.

## Meals

1. Open **Meals > My targets**. Enter your height, weight, age, activity and goal, what you don't eat, and how many meals you want. The planner works out your daily calories, protein, carbs, fat and fibre.
2. Go to **Plan** and choose **Plan this week** or **Plan this month**. Tap a meal to see the ingredients and method, change it or swap it for another. Tick what you have eaten to follow the day against your targets.
3. **Shopping** adds up the ingredients for the week or month.

Under **My plans** you can write your own plans and meals, save a week from the calendar, and use a plan from any date. Weight and body measurements are logged under **My targets**, and the targets follow your latest weight.

**Import and export:** a plan can be saved as JSON, which any planner can import with everything in it, or as CSV for a spreadsheet. A plan file holds only the meals, never your measurements. To import a plan made elsewhere, save it as CSV with one meal on each line:

```
day,meal,name,kcal,protein,carbs,fat,fibre,ingredients
1,breakfast,Skyr with granola,380,28,45,9,5,
1,dinner,Baked salmon,,,,,,Salmon 150 g; Potatoes 250 g
```

Only `name` is needed. The day can be a number, a weekday or a date. If the numbers are left out, they are worked out from ingredients the planner knows.

**How the targets are calculated:** energy at rest comes from the Mifflin-St Jeor formula and is multiplied by an activity factor. A goal of losing or gaining adds or removes 7,700 kcal for each kilo. The planner won't plan a very low intake, weight loss for someone underweight, pregnant or breastfeeding, or any targets for people under 18. Everything is an estimate for healthy adults, not medical advice.

Nutrition values are from the U.S. Department of Agriculture's [FoodData Central](https://fdc.nal.usda.gov/) (SR Legacy). Carbs include fibre, as on American labels. European labels leave it out.

## Exercise

1. Open **Exercise > Setup**. Choose your goal, experience, training days, time and equipment, and anything to go easy on, such as your knees.
2. **Make my program** builds the workouts. Look them over, swap or change any exercise, then put the program on the calendar for up to 16 weeks. It can build up week by week, with every fourth week lighter.
3. Under **Workouts**, fill in and tick each set. A rest timer starts by itself. When you reach the top of the range in every set, the planner suggests more weight for next time.
4. **Progress** shows a chart and history for each exercise.

Under **Programs** you can also write your own program from more than 100 exercises or ones you add yourself.

**Import and export** work as for meals, as JSON or CSV. A CSV file has one exercise on each line, and only `exercise` is needed:

```
day,exercise,sets,reps,weight,rest,notes
Monday,Barbell back squat,3,5-8,40 kg,2:00,
Monday,Plank,3,30 s,,45,
Thursday,Run,1,25 min,,,Easy pace
```

The programs are general advice for healthy adults. Ask a doctor first if you have a health condition or an injury.

## Syncing

Changes show up on your other open devices within a second or two. If the live connection is blocked, for example by a proxy, they arrive within about 20 seconds.

- **Without a connection,** an open page keeps your changes in that browser and sends them when the server is back.
- **If two devices change the same entry,** the changes are combined. If both changed the same detail, such as the name of a program, the later one is kept. If both changed the same line of a note, both versions stay in the note.
- **If one device deletes an entry that another has edited,** the edited entry stays.
- **After an update of the planner,** open pages load the new version by themselves once you're not in the middle of something.

Putting a program on the calendar copies its workouts to those days. Changing the program later doesn't change days that are already on the calendar.

## Everyday tasks

Run these in the planner folder. With Node.js, set `DATA_DIR` first, as in step 3 of the installation.

| Task | Node.js | Docker |
|---|---|---|
| Start | `node app/server.js` | `docker compose up -d` |
| Stop | `Ctrl+C` | `docker compose stop` |
| Restart | Stop, then start | `docker compose restart` |
| Add a login, or reset a forgotten password | `node app/server.js user name` | `docker compose exec planner node /app/server.js user name` |
| Make another login the admin | `node app/server.js admin name` | `docker compose exec planner node /app/server.js admin name` |
| See failed sign-ins | Shown in the window | `docker compose logs planner` |

You can change your own password in **Settings**. Other people can register with "Create an account" on the sign-in page while the admin allows it.

**Accounts:** the admin sees all accounts in **Settings**, with their size and last visit, and can delete them. Deleting removes the person's entries for good. They could register again, so turn off "Let people create an account" if you want to keep them out. There is one admin at a time.

### Update

Make a backup first. Then get the new version with `git pull`, or download the ZIP again and replace the `app` folder. Keep your `data` folder. Restart the planner afterwards.

With Docker, this also updates Node.js:

```
docker compose pull
docker compose up -d
docker compose restart
```

### Back up

- **Your own entries:** Settings > Save backup. This includes your meals, measurements, programs and workout log. Restore backup brings them back, also on another planner.
- **Everything, with all accounts:** stop the planner, copy `data/planner.db` somewhere safe, and start it again. To restore, stop it and put the file back.

## Settings and customising

- **Location:** each person picks a country and city in Settings. This sets the holidays, the first day of the week, daylight, weather and the sky on the front page. Iceland is used until they choose. Holidays that apply only in some regions are listed but not marked as public holidays.
- **More countries or cities:** edit `app/public/places.js`. The comments at the top explain the format. Restart afterwards.
- **More foods, recipes or exercises:** edit `app/public/foods.js` or `app/public/exercises.js`, and restart. This adds them for everyone on your planner. Each person can also add their own meals and exercises in the planner itself.
- **More years:** change `LAST` at the top of the same file. New Zealand's Matariki dates are a fixed list there, so extend that too.
- **Another port:** with Node.js, set `PORT` the same way as `DATA_DIR`. With Docker, change the first `8027` in the `ports` line of `compose.local.yaml` (or `compose.yaml` if you use the tunnel setup), for example `"127.0.0.1:9000:8027"`.
- **Weather** comes from [Open-Meteo](https://open-meteo.com/), which is free for non-commercial use and needs no account. The rest of the planner works without it.

## If something goes wrong

| Problem | Solution |
|---|---|
| `No such built-in module: node:sqlite` | Node.js is too old. Install version 22.13 or newer. |
| The login you created doesn't work, or it says "No login exists yet" | `DATA_DIR` wasn't set in this window, so the planner used another folder. Set it as in step 3 and start again. |
| `EACCES: permission denied, mkdir '/data'` | The same cause: set `DATA_DIR` first. |
| `EADDRINUSE` | Port 8027 is taken. Close the other planner window, or use another port. |
| Docker: "Put the name of the cloudflared network in .env" | Do [step 3](#3-choose-the-setup) of the Docker installation, or create `.env` for your tunnel. |
| Docker: "unable to open database file" or "readonly database" | On Linux, run the `chown` command from [step 4](#4-linux-only-allow-it-to-save). |
| "Too many attempts" | Wait 15 minutes, or restart the planner. |
| "wrong origin" when signing in | Your reverse proxy changes the `Host` header. See [Your own reverse proxy](#your-own-reverse-proxy). |
| No "Create an account" link | The admin has turned it off, no login exists yet, or there are already 50 accounts. |

## Security and privacy

- Without signing in, visitors see only the sign-in and registration pages. Everyone sees only their own entries. The admin sees account names, sizes and last visits, but not entries.
- Passwords are stored as salted scrypt hashes, never as text.
- Sign-ins are limited to 10 per address, including successful ones, and 100 failed ones in total per 15 minutes. New accounts are limited to 5 tries per address and 20 in total. A flood of guesses can block sign-ins from new places for up to 15 minutes, but devices already signed in, and places where you have signed in since the last restart, keep working.
- Each account can store up to 10 MB, so nobody can fill your disk, and has a limit on requests at the same time.
- The session cookie can't be read by scripts and lasts 30 days from your last visit. Only a hash of it is stored.
- The Docker container runs without root, with a read-only filesystem and no extra privileges.
- Entries, including body measurements, are **not** encrypted in the database, so anyone with admin access to the machine can read them. If you use Cloudflare, it can technically see the traffic passing through.
- There is no two-step sign-in. With Cloudflare, you can add an Access policy in front of the planner as a second lock.
- The server sends Open-Meteo only the coordinates of the chosen city, never anything about the person asking.

## What's in the folder

| Path | Contents |
|---|---|
| `app/` | The website and its server |
| `data/` | The database with all accounts and entries. Never publish it. Git ignores it. |
| `docs/` | The pictures in this README |
| `compose.local.yaml` | Tells Docker how to run the planner without a tunnel |
| `compose.yaml` | The same, for use with a Cloudflare Tunnel in Docker |

## Licence

The planner is available under the [MIT licence](LICENSE).

The fonts, Figtree and Familjen Grotesk, have their own licences in [`FONT-LICENSES.txt`](app/public/FONT-LICENSES.txt).
