<p align="center">
  <img src="docs/images/cover.png" alt="Schwa. Every English sound, learned by ear: a map of all 41 sounds colored by score, with an AI coach tip" width="100%">
</p>

# Schwa: English pronunciation trainer

**Train your ear to hear every sound of American English, so you can understand it and say it clearly.**

<p>
  <img alt="React Native" src="https://img.shields.io/badge/React%20Native-Expo%20SDK%2058-1f6f78">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-1f6f78">
  <img alt="Amazon Polly" src="https://img.shields.io/badge/Amazon%20Polly-10%20neural%20voices-c2622f">
  <img alt="Amazon Bedrock" src="https://img.shields.io/badge/Amazon%20Bedrock-Claude-7a4b9c">
  <img alt="AWS" src="https://img.shields.io/badge/AWS-Terraform-7a4b9c">
  <img alt="Tests" src="https://img.shields.io/badge/tests-84%20passing-1f6f78">
</p>

> 🚧 In active development. The sound map, four listening games, per-sound scores, adaptive practice and the AI coach work today. Type & Listen is next.

---

## Why this app

Most learners stall at the same point. They know the words, but they can't hear the difference between *ship* and *sheep*, *three* and *tree*, *bad* and *bed*. Their native language doesn't have those sounds, so the ear files both under one, and the mouth follows the ear.

This app trains **sounds, not vocabulary**. It's built around four ideas from pronunciation research:

- **Being understood matters more than sounding native.** The goal is intelligibility, not a perfect accent.
- **Some contrasts matter more than others.** Pairs that change meaning in everyday words, like /ɪ/ vs /i/ or /æ/ vs /ɛ/, come first. That's the idea of *functional load*.
- **Many voices beat one voice.** Hearing the same contrast from many speakers is one of the best-supported ways to train the ear ([high variability phonetic training](https://www.cambridge.org/core/product/6ABB8C1F32D88D53EA8D05A4565E76F6/core-reader)).
- **Practice goes where you miss.** Every answer is measured, and the next rounds lean toward your weak sounds.

It's made with Turkish speakers in mind. The 15 English sounds that don't exist in Turkish are marked, and the letter-name games target classic traps like E /i/ vs I /aɪ/.

## How it teaches

<p align="center">
  <img src="docs/images/learning-loop.svg" alt="The learning loop: learn, train, measure, coach, focus, and repeat" width="100%">
</p>

1. **Learn.** Explore a map of all 41 sounds, see each one in IPA with example words, and hear them.
2. **Train.** Play short listening games. Every word is spoken by a different natural voice each time.
3. **Measure.** Each answer updates a 0-100 score for that sound and records what you picked instead, so the app knows *what* you mix up, not just *that* you missed.
4. **Coach.** When you want a bigger picture, the AI coach turns your scores into a short report and a practice plan.
5. **Focus.** Weak sounds come back more often on their own, or you can drill one contrast at a time. Then the loop starts again with fresh scores.

## Features

### 🗺️ Sound map
All 41 sounds of American English, grouped the way phoneticians group them: monophthongs, diphthongs, plosives, affricates, nasals, fricatives and approximants. Each sound has its IPA, example words with audio, the sounds it's most often confused with, your current score, and a badge when it doesn't exist in Turkish.

### 📚 Practice lists
"Practice this sound" gives you 20 words at a time from a pool of up to 150 per sound. About 70% of each set is new and 30% is review. You can hide the word or the IPA and guess from the sound alone.

### 👂 Listening games
| Game | What you do | What it trains |
|---|---|---|
| **Word pairs** | Hear a word and pick it: *ship* or *sheep*? *three* or *tree*? | 460 minimal pairs across 28 contrasts |
| **Find the vowel** | Hear a word, see its IPA with the vowel missing (/ʃ _ p/), pick the vowel | Stressed vowels against their two closest look-alikes |
| **Letter names: speed** | Hear a letter name and tap it as fast as you can | A /eɪ/, E /i/, I /aɪ/ and the consonant traps (G/J, B/V…) |
| **Spelling** | A word is dictated letter by letter, as on a phone call; fill in the blanks | Spelling names and emails out loud |

### 📊 Scores
Every answer in the games is scored. Each sound gets a 0-100 score from your last 20 answers, so improvement shows up quickly, along with the sound you confuse it with most. Letters are scored on speed and accuracy. Red, orange and green badges show what to work on next.

### 🎯 Adaptive practice and focus mode
- **Adaptive picking.** Word pairs, Find the vowel and Letter speed choose weak items more often. An item's weight is 100 minus its score, so a sound at 30 comes up about five times as often as one at 90, while strong sounds still return now and then.
- **Focus mode.** Open a game focused on one sound and its usual mix-up, e.g. mostly /ɪ/ vs /i/ pairs. Start it from a sound's page, from the scores screen ("Practice this sound") or from the AI coach. A focused session still mixes in other items, so the answer is never predictable and the score stays honest.

### 🧑‍🏫 AI coach
One tap sends a small, already-scored summary of your progress (never raw answers) to Claude and returns a report in Turkish:

- a short overview,
- up to five strengths,
- up to five weak points, each with the reason (your score and what you mix it up with),
- a practice plan where every step opens the right game, already focused.

Example weak point, from a test summary:

> **/ɪ/** · Skor %45 ve 20 denemede 8 kez /i/ ile karıştırdın. Bu, İngilizcede anlam değiştiren en önemli ayrımlardan biri (ship/sheep gibi). İyi haber: trendin +20 puan, yani son denemelerde ilerliyorsun.
>
> *(Score 45%, mixed up with /i/ 8 times in 20 tries. One of the most important meaning-changing contrasts in English. Good news: your trend is +20, so you're improving.)*

A new report unlocks after 30 more answers, and the server allows 20 requests a day.

### 🔊 Ten voices
Every word is recorded by 10 natural American voices, and the games rotate them so you rarely hear the same speaker twice in a row. You can also pick a single voice or your phone's built-in voice.

## Architecture

<p align="center">
  <img src="docs/images/architecture.svg" alt="Architecture: audio pipeline built once into S3 and CloudFront; on the phone, the Expo app plays cached clips and sends scores through API Gateway and Lambda to Claude on Amazon Bedrock" width="100%">
</p>

### Engineering highlights

**What you see is what you hear.** Many English words have more than one pronunciation (*read*, *live*, *record*). Every clip is generated with an SSML `<phoneme>` tag built from the IPA the app shows, so the audio can never contradict the transcription.

**Pre-generated audio, near-zero running cost.** All 31,000 clips were synthesized once (about $3 of Polly), stored in a private S3 bucket and served through CloudFront. No server sits in the audio path, and repeat plays come from the phone's cache.

**Data pipeline, not hand-typed lists.** Word pools, IPA and minimal pairs are generated from the CMU Pronouncing Dictionary and a frequency list. Pairs are found automatically, so each one differs in exactly one sound with the same stress pattern.

**The phone computes, the model interprets.** Scores, mix-ups and trends are calculated on the device by tested code. Claude only reads that summary and explains it; it never has to calculate anything. Its answer is constrained to a JSON schema (structured output) and validated again in the app before it's shown.

**Cost and abuse limits by design.** The coach endpoint needs an API key and has a hard daily quota in API Gateway, and the Lambda role can call only one model. A typical report costs a few cents.

**Small, tested logic.** Session building, voice rotation, stress detection, ARPAbet-to-IPA conversion, scoring, adaptive weights, focus filtering and the coach's request handling are pure functions covered by unit tests (84 in the app, 8 in the Lambda).

## Tech stack

| Layer | Technology |
|---|---|
| Mobile | React Native, Expo SDK 58, TypeScript (strict), Expo Router with native tabs |
| Audio | expo-audio, expo-file-system (local cache), expo-speech (fallback) |
| Speech synthesis | Amazon Polly, 10 neural en-US voices, SSML phoneme tags |
| Audio delivery | Amazon S3 (private), Amazon CloudFront (origin access control) |
| AI coach | Amazon API Gateway (API key, usage plan), AWS Lambda (Node.js), Amazon Bedrock (Claude), Zod |
| Infrastructure | Terraform |
| Pronunciation data | CMU Pronouncing Dictionary, ARPAbet → IPA |
| On-device storage | AsyncStorage (scores, seen words, last coach report, voice choice) |
| Tests | Node test runner |

## Roadmap

- [x] Sound map with example words and IPA
- [x] Practice mode with rotating word sets
- [x] 10-voice audio on S3 + CloudFront
- [x] Listening games: Word pairs, Find the vowel, Letter names, Spelling
- [x] Scores per sound and per letter, with your most common mix-ups
- [x] Adaptive practice and focus mode (Word pairs, Find the vowel, Letter speed)
- [x] AI coach report with a practice plan
- [ ] Type & Listen: type any sentence, hear it, see the IPA (Lambda + Polly)
- [ ] Listening in context: fast speech and words inside sentences
- [ ] TestFlight release

## Run it yourself

The repo has **no keys or URLs of mine**. You can run the app with nothing set up, then add your own AWS account for the extra features. Each step is optional.

| Level | What you get | What you need |
|---|---|---|
| 1. Just run it | Sound map, all games, scores, adaptive practice. Words are spoken by your phone's built-in voice. | Node.js 20+, the Expo Go app on your phone |
| 2. Real voices | 10 Amazon Polly neural voices instead of the phone voice | Your own AWS account |
| 3. AI coach | A personal report: weak sounds, strengths and what to practice next | Your own AWS account with Amazon Bedrock access |

### 1. Just run it

```bash
git clone https://github.com/erdemcetinn/english-pronunciation-app.git
cd english-pronunciation-app
npm install
npx expo start
```

Scan the QR code with your phone camera (iPhone) or the Expo Go app (Android). No `.env` file is needed: without one, the app uses the device voice and the AI coach says it is not set up.

### 2 and 3. Connect your own AWS account

Everything below runs in **your** AWS account and is billed to you. Costs for personal use are small (S3 + CloudFront for the audio, a few cents per AI coach report), but set an AWS budget alert anyway.

**Before you start**

- Install the [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) and [Terraform](https://developer.hashicorp.com/terraform/install) (1.6+).
- Sign in with your own credentials: `aws configure` (or `aws sso login`). Check with `aws sts get-caller-identity`. Terraform and the scripts use these credentials; nothing is read from this repo.
- For the AI coach: in the Amazon Bedrock console (us-east-1), make sure Anthropic Claude models are enabled for your account. The default model is set in `infra/variables.tf` (`assessment_model_id`); change it if your account offers a different one.

**Deploy**

```bash
# AI coach backend dependencies (they are zipped into the Lambda)
cd lambda/assessment && npm install && cd ../..

# Create the S3 bucket, CloudFront, API Gateway, Lambda and IAM role in your account
cd infra
terraform init
terraform apply
cd ..

# Generate the Polly audio into your bucket (one time; takes a while)
npm run generate:audio -- --bucket "$(cd infra && terraform output -raw audio_bucket)"
```

**Point the app at your backend**

```bash
cp .env.example .env
```

Fill in `.env` with your own values:

```bash
cd infra
terraform output -raw audio_base_url       # -> EXPO_PUBLIC_AUDIO_BASE_URL
terraform output -raw assessment_url       # -> EXPO_PUBLIC_ASSESSMENT_URL
terraform output -raw assessment_api_key   # -> EXPO_PUBLIC_ASSESSMENT_API_KEY
```

Restart `npx expo start`. `.env` and the Terraform state are in `.gitignore`, so your values never get committed.

> **Good to know:** `EXPO_PUBLIC_*` values are built into the app bundle, so the API key is not a real secret once you share a build. That is why the API has a daily quota (`assessment_daily_quota`, default 20 reports per day) that caps your Bedrock bill. Do not hand out builds made with your key unless you are fine with that quota being used.

**Remove everything later:** `cd infra && terraform destroy` (empty the audio bucket first).

<details>
<summary>Rebuild the word data and run the tests</summary>

```bash
npm run build:words         # needs data/raw/cmudict.dict and the frequency list (see script header)
npm run verify:phonemes
npm test
cd lambda/assessment && npm test
```
</details>

## License

MIT
