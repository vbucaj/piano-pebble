# Start here · PianoPebble

**[Install PianoPebble through TestFlight, step by step](testflight.md)** · Already see **Prepare for Submission**? [Continue at Step 3](testflight.md#step-3--check-the-bundle-id).

**Start with Ask Pebble on iPhone and save lessons on the device.** Deploy one PianoPebble service on Render to connect to OpenAI. Later, add a PostgreSQL database to that same service for cloud backups.

## What goes on the iPhone?

```mermaid
flowchart LR
    phone["iPhone"] <--> api["PianoPebble on Render"]
    api <-->|"AI tutoring"| ai["OpenAI"]
    api <-.->|"Backups later"| db[("PostgreSQL")]
    style phone fill:#e2f5ec,stroke:#357d65,color:#153d2e
    style api fill:#eee9ff,stroke:#7857af,color:#36235d
    style db fill:#fff3d9,stroke:#a97017,color:#563905
```

- **Offline practice** · Scanning, playback, saved lessons, built-in tips and keyboard diagrams work without Render or an internet connection.
- **AI tutor** · The service on Render checks the family code and asks OpenAI for coaching, answers and pictures. Your PC can be off.
- **Cloud backups** · Families can choose which learner to back up and restore on another phone. The original photo stays on the device.

## From your PC to the App Store

1. **[Set up Ask Pebble on Render](private-tutor.md)**. Your PC’s `.env` stays local. Save the API key privately on Render.
2. **[Install the app through TestFlight](testflight.md)**. GitHub builds the app with the service address. Apple delivers it to your iPhone.
3. **[Prepare for the App Store](release.md#4-submit-and-release)**. Review AI safeguards, publish support and privacy pages, and submit the tested build for review.

**When you want backups**, [add PostgreSQL and build an updated app](portable-api.md#add-backups-to-an-existing-tutor). You can do this during the beta.

## AI-driven development

**You set the stopping point.** For example, you can let Codex edit and test a feature, then take over to review the diff before anything goes to GitHub.

```mermaid
flowchart LR
    goal["You<br/>Set scope"] --> work["Codex<br/>Edit and test"]
    work --> review{"You<br/>Approve push?"}
    review -->|"Revise"| work
    review -->|"Yes"| push["Codex<br/>Push branch"]
    review -->|"Stop"| local["Keep changes local"]
    classDef human fill:#fff0cc,stroke:#966000,color:#452b00
    classDef agent fill:#deefff,stroke:#276699,color:#103653
    class goal,review human
    class work,push agent
```

[Choose when Codex should ask you](ai-driven-development.md#choose-a-stopping-point) · [Set up Apple and GitHub](ai-driven-development.md#first-time-apple-and-github-setup) · [Resume an iPhone release](ai-driven-development.md#resume-an-iphone-release)

## Run the full app locally

[Follow the Windows walkthrough](local.md) to test scanning, playback, saved lessons and OpenAI in a browser. You can skip Render and Apple for this.
