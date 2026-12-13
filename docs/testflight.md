# Getting Called It onto TestFlight

Plain steps for DJ. About 30 minutes of your time, plus waiting on Expo's build line and Apple.

## 0. Before you start (once)

- Your Apple Developer Program membership is active (the personal account, not your employer's).
- At appstoreconnect.apple.com, accept any agreement banner (Business, Agreements). TestFlight won't work until you do.
- Supabase: anonymous sign-ins are on (project called-it, Authentication, Sign In / Providers).

## 1. The build (Terminal on your MacBook Air)

Open **Terminal** (press Command + Space, type Terminal, press Return). Copy and paste these lines one at a time, pressing Return after each.

The first time only (this puts the app in a folder called `called-it` in your home folder, `/Users/<you>/called-it`):

```
cd ~
git clone https://github.com/RopeandRun/called-it.git
```

Then, every time you build:

```
cd ~/called-it
git pull
npm install
npx eas-cli@latest build --platform ios --profile production --auto-submit
```

It asks a few things the first time:

- **Log in to your Apple account?** Yes, with your developer Apple ID. It may send a code to your phone.
- **Generate a new Apple Distribution Certificate / Provisioning Profile?** Yes. Expo makes and keeps them. (If it offers to reuse Lumi's certificate, that's fine too.)
- **Push Notifications key?** No. Called It doesn't use push.
- It creates the app in App Store Connect as **Called It: Movie Theories** (bundle ID `com.djbassett.calledit`). If it says that name is taken, tell Claude; the fallback is "Called It - Fan Theories" (change `appName` in `eas.json`).

The Terminal can be closed once it says the build is queued. The link it prints shows progress at expo.dev. When the build finishes it uploads to App Store Connect by itself; Apple emails you when it's processed (10 to 30 minutes).

If anything fails, copy the expo.dev link and send it to Claude.

## 2. TestFlight setup (App Store Connect website)

Apps, **Called It: Movie Theories**, **TestFlight** tab.

1. **Test Information** (left side, under General Information). Paste from `docs/app-store-connect.md`: beta description, feedback email, privacy policy URL, marketing URL (optional), and the **Beta App Review Information** (contact name, phone, email, review notes). No sign-in is required: leave "Sign-in required" unchecked.
2. **Export compliance**: if the build shows "Missing Compliance", it shouldn't (the app declares no non-exempt encryption), but if asked: "None of the algorithms mentioned above".
3. **Internal Testing**, press **+**, name it `DJ`, add yourself. Install TestFlight on your iPhone and you'll see the app right away (no review for internal testers).
4. **External Testing**, press **+**, name it `Movie Night`. Add the build, then **Submit for Review**. Beta App Review is usually under a day.
5. Once approved: in the Movie Night group, **Public Link**, **Enable Public Link**. Send that link to your friends. They install TestFlight, then tap the link.

## 3. Make your real group

On your iPhone in TestFlight (or the web version), open Called It, **Create a group**, name it **Doomsday Night**, your name. You're the host. The code shows on the Crew tab. Send that code with the TestFlight link.

## 4. Your Android friend

Send him https://ropeandruns-team-called-it.expo.app. In Chrome: menu, **Add to Home screen**. Same group, same live reveals.

## Updating later

Web updates deploy by themselves on every push to `main`. A new iPhone build is the same command as step 1; the build number goes up by itself.
