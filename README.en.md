<div align="center">

# hxaxd-research

<p><a href="README.md">中文</a> &nbsp;·&nbsp; <b>English</b></p>

<h3>Move your research forward with your voice, from your mobile device.</h3>

<p>Your computer · Your network · Your compute</p>

<p>
  <a href="#quick-start"><b>Get started</b></a> &nbsp;·&nbsp;
  <a href="#why-use-it">Why use it?</a> &nbsp;·&nbsp;
  <a href="#start-with-a-research-question">Examples</a> &nbsp;·&nbsp;
  <a href="https://github.com/hxaxd/hxaxd-research/issues">Feedback</a>
</p>

<sub>Browser access &nbsp; / &nbsp; ChatGPT subscription &nbsp; / &nbsp; Mobile access through <a href="https://github.com/hxaxd/remote-everything">Remote Everything</a> &nbsp; / &nbsp; Designed for landscape tablets</sub>

</div>

Find papers, translate them, understand them, design experiments around your ideas, write code, run and analyze results, then write, submit, and publish your paper. hxaxd-research aims to let you work through this entire research cycle with AI: pick up your mobile device and speak your request, wherever you can connect to your research environment.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/workbench-dark.png">
  <source media="(prefers-color-scheme: light)" srcset=".github/assets/workbench-light.png">
  <img src=".github/assets/workbench-light.png" alt="Research workbench: materials on the left, a document with equations and tables in the center, and AI discussion with quoted passages on the right">
</picture>

<p align="center"><sub>Nothing fancy. Just a familiar, comfortable interface.</sub></p>

Read, ask questions, and make decisions on your mobile device. AI handles files and runs code on your own computer, using your network and compute, and brings the results back to you.

## Why use it?

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Take your research environment with you</h3>
      <p>Use <a href="https://github.com/hxaxd/remote-everything">Remote Everything</a> to reach your computer from your mobile browser, while your files and experiments stay in your research environment.</p>
    </td>
    <td width="50%" valign="top">
      <h3>Keep reading. Speak your next step.</h3>
      <p>When a question comes up, ask the assistant aloud without leaving what you’re reading.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Settle into reading on your tablet</h3>
      <p>Read documents side by side on a landscape tablet to compare methods and conclusions across papers.</p>
    </td>
    <td width="50%" valign="top">
      <h3>Use the ChatGPT subscription you already have</h3>
      <p>Use an eligible ChatGPT subscription to keep reading papers and running experiments.</p>
    </td>
  </tr>
</table>

### Two core choices behind paper translation

1. **Start with the source, then translate and rebuild.** Find the paper's TeX project or official HTML and translate it into Chinese. Preserve the TeX project structure and recompile it, or translate the HTML and render it again. OCR is used only when those sources are unavailable and all you have is a PDF. Working from the source preserves text, equations, citations, and section relationships while reducing recognition and layout reconstruction errors.
2. **Give the original text to a capable model for accurate, readable, academically polished Chinese.** Use the full paper's context to understand concepts and arguments, keep terminology consistent, and preserve the original logic and detail while producing natural, clear Chinese that helps you understand the paper.

## Quick start

### Windows installers

[Online installer](https://github.com/hxaxd/hxaxd-research/releases/latest/download/hxaxd-research-windows-x64-online.exe) · [Offline installer](https://github.com/hxaxd/hxaxd-research/releases/latest/download/hxaxd-research-windows-x64.exe) · [SHA-256 checksums](https://github.com/hxaxd/hxaxd-research/releases/latest/download/SHA256SUMS.txt)

For Windows x64. The online installer downloads and verifies the matching offline package. The offline package includes the runtime and the built workbench. You can install it without Node.js, Git or an agent.

Open **hxaxd-research** from the Start menu. The workbench starts at sign-in by default. Change this during setup or from the system tray. Closing the browser keeps the workbench running. Choose **Quit workbench** in the tray before upgrading. Run the new installer to update. Uninstalling preserves configuration and data under `%LOCALAPPDATA%\hxaxd-research\.runtime`.

### Install with an agent

Send this request to an agent with access to the target computer.

> Install and start https://github.com/hxaxd/hxaxd-research . Read AGENTS.md and the workbench maintenance skill first. Keep existing data. Tell me where to open the workbench, where it stores my data and how to start and stop it.

On Linux the default is a systemd user service. Reuse an existing process manager such as Remote Everything if it already manages the workbench. See the [maintenance skill](src/maintenance/skills/workbench-maintenance/SKILL.md).

### First launch

Open **<http://127.0.0.1:8642>** on the host computer. In **Settings → Model**, sign in to ChatGPT or configure a model provider. Cloud inference requires network access and provider credentials. Install translation, OCR and TeX tools when needed.

<details>
<summary>Run from source and develop</summary>

With Git and Node.js 24+ installed, run these commands from the repository root.

```sh
npm run setup
npm start
```

Setup installs locked dependencies, refreshes templates and builds the production app. See `config.default.jsonc` for defaults and `.runtime/config.jsonc` for active settings. Use `npm run dev` for development. After [setting up the translation environment and browser](src/maintenance/skills/workbench-maintenance/SKILL.md#开发与发布), run `npm run check` to build and test the production app. Windows packaging runs this check automatically.

</details>

## Start with a research question

1. Create a workspace and import the materials relevant to your question.
2. Read through the materials and ask the assistant aloud when a question comes up.
3. Turn the discussion into notes or a draft, then keep working in the same workspace.

<details>
<summary><b>Find papers → Translate → Understand together</b></summary>

> Find papers on small object detection, download them into the workspace, and open the one most worth reading first.

> Translate this paper directly, then let's read it section by section, starting with the method.

</details>

<details>
<summary><b>An idea → Experiment design → Implementation and validation</b></summary>

> I'd like to replace the module we just discussed with this approach. Help me design a minimal experiment to test it. Once we agree on the plan, write and run the code.

Open a CSV, TSV, or Excel file in the reader and select data to quote in the conversation. You can also switch to source view to edit CSV and TSV files.

> Which experiments account for most of the improvement? Plot accuracy against runtime so I can compare the chart with the original table.

The assistant can create an HTML chart. Follow the link in the reply to view it alongside the data. For interactive charts, run scripts only if you trust the page.

</details>

<details>
<summary><b>Literature and experiment records → A paper draft</b></summary>

> Use our literature, code, and experiment records to draft the method and experiments sections. Flag claims that need more evidence, and let's revise the paper together.

</details>

### Fonts and layout

Open **Settings → Fonts** to choose separate fonts for the interface, reading, chat and code. The interface font size sets the base size. Scale each of the other three areas independently. Select **Custom font** and enter an installed font name. In supported browsers, **Browse device fonts** lets you grant access to the font list, which stays on your device.

Reading settings apply to Markdown. PDFs and web pages keep their own layout. **Settings → Appearance** controls list and message spacing, corner radius and motion. **Settings → General** scales the entire interface. Preferences stay in the current browser, so you can use different layouts on your phone and computer.

### Resuming after a service restart

A restart interrupts the current response. Select **Continue** or send a new message in the same conversation. You can answer an outstanding question in the composer. Queued messages stay on hold until you select **Resume sending** or the next response finishes.

## Skills

Type `/` in the composer to find skills. Use `/skill:research` for literature searches, novelty checks, experiment design, writing or peer review and `/skill:document-workbench` for Word, Excel, PowerPoint or PDF files. Use `/skill:browser-use` to [interact with an existing Chrome or Edge session](SKILLS.md#使用已登录的浏览器) on the computer running the workbench. Manage built-in, personal and workspace skills in Settings → Skills. See the [skill catalog and maintenance guide](SKILLS.md) (in Chinese) for optional dependencies and source locations.

## Data and scope

<details>
<summary><b>Storage, model calls, and execution permissions</b></summary>

- **Local storage:** Materials, conversations, and model credentials are saved in `.runtime/data/` by default.
- **Model calls:** When using a cloud service, relevant context is sent to the provider you choose.
- **Personal use:** No platform account is required. The workbench listens on the loopback interface by default. The agent can access files and programs permitted by the account running it.

</details>

## Contributing

Share your research workflows or report problems in [Issues](https://github.com/hxaxd/hxaxd-research/issues). Code contributions are welcome too.

The [interface design guide](DESIGN.md) (in Chinese) explains how the panes work together. The [browser tests](tests/browser/run.mjs) describe what users can do. The [API tests](tests/api) cover workspaces, files, conversations, models and speech. The [command-line tests](tests/commands) cover installation, configuration, model calls, citations and translation. To run just the conversation tests, use `npm run test:node -- tests/api/conversations`.

<p align="center">
  <a href="LICENSE">MIT License</a> &nbsp;·&nbsp; © 2026 hxaxd
</p>
