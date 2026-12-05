# Perfume Market Research Survey

A survey website for a perfume market research project. It asks people aged 10–20 how they choose, buy and wear perfume, and saves every response as a new row in a Google Sheet.

![Perfume Market Research Survey: a glass perfume bottle on a cobalt background](assets/img/og-image.png)

- **25 multiple-choice questions** in 5 chapters, one question per screen
- **Your bottle fills as you answer.** Each answer adds a drop, and each chapter adds a new colour of liquid
- Works on phones, tablets and computers, with keyboard shortcuts on computers (A–D to answer, Enter to continue)
- **Progress is saved on the device.** People can close the page and continue later
- People can review and change their answers before sending
- **Responses are written straight to Google Sheets.** The sheet also gets a Summary tab with live counts and percentages
- **Anonymous:** no names, emails or sign-ins
- Plain HTML, CSS and JavaScript with nothing to install or build. The fonts are included (open licence).

## What's in this folder

```
index.html             the website (all screens)
assets/js/config.js    ← the only file you need to edit: your Google Apps Script URL goes here
assets/js/questions.js the 25 questions and the 5 chapters
assets/js/app.js       how the survey works (progress, saving, sending)
assets/css/styles.css  the look
assets/fonts/          Instrument Serif and Manrope (SIL Open Font License)
assets/img/            icons and the image shown when the link is shared
apps-script/Code.gs    the Google Sheets connector (pasted into Apps Script, not hosted)
```

---

## 1. Connect the Google Sheet

The website can't write to Google Sheets directly. A small Google Apps Script receives each response and adds it to the sheet. Set it up once, with the Google account that owns the spreadsheet (about 5 minutes):

1. Open the Google Sheet you want the responses in.
2. In the menu choose **Extensions → Apps Script**. A code editor opens in a new tab.
   The script saves responses to the spreadsheet you opened it from, so there is no ID to copy.
3. Delete everything in the editor. Paste the **entire** contents of [`apps-script/Code.gs`](apps-script/Code.gs), then click the **Save** icon.
4. In the toolbar, choose **`setup`** in the function list and click **Run**.
   Google asks for permission the first time: **Review permissions** → pick your account → **Advanced** → **Go to … (unsafe)** → **Allow**.
   (The "unsafe" warning appears for any script you write yourself. This one only writes to this spreadsheet.)
   When it finishes, your spreadsheet has a formatted **Responses** tab (one column per question) and a **Summary** tab.
5. Click **Deploy → New deployment**. Click the gear icon next to "Select type" and choose **Web app**. Set:
   - **Execute as:** Me
   - **Who has access:** Anyone

   Click **Deploy** and copy the **Web app URL**. It looks like `https://script.google.com/macros/s/AKfy…/exec`.
6. Open [`assets/js/config.js`](assets/js/config.js) and paste the URL between the quotes:

   ```js
   window.SURVEY_CONFIG = {
     scriptUrl: 'https://script.google.com/macros/s/AKfy…/exec',
   };
   ```

   On GitHub you can do this in the browser: open the file, click the pencil icon, paste, then **Commit changes**.

**Check that it worked:** open the Web app URL in your browser. It should say
`{"result":"success","message":"The perfume survey connector is running.","responses":0}`.

> **Until the URL is filled in**, the site runs in **preview mode**. Everything works, but a yellow strip at the top says *"Preview mode · not connected to Google Sheets"* and nothing is saved. Once the URL is added, the strip disappears.

> **If you change `Code.gs` later**, publish the change with **Deploy → Manage deployments → pencil icon → Version: New version → Deploy**. The URL stays the same. (Creating a *new* deployment instead gives you a new URL, which you would then need to paste into `config.js` again.)

## 2. Put the website online (free, with GitHub Pages)

1. In this GitHub repository, go to **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to *Deploy from a branch*. Choose the branch that holds these files and the **/ (root)** folder, then click **Save**.
3. After a minute or two the survey is live at:
   **https://reyhaan07.github.io/Survey/**

Share that link. Messaging apps show the preview image from `assets/img/og-image.png`.
The page also works from any other static host, such as Netlify or Cloudflare Pages: just upload the folder.

## 3. Test it

1. Open the live site. Check that the yellow preview strip is **gone**, which means it's connected.
2. Answer all 25 questions and click **Submit my answers**.
3. A new row should appear in the **Responses** tab within a few seconds. Afterwards, delete your test row.

## Reading the results

**Responses tab:** one row per person.

| Column | What it holds |
| --- | --- |
| Timestamp | when the response arrived |
| Q1 … Q25 | the chosen answer, written out in full (for example `₹200–₹500`) |
| Time taken (seconds) | how long the person took, from the first question to sending |
| Response ID | a random code, used to make sure a response is never saved twice (for example if the internet drops while sending) |

**Summary tab:** for every question it shows how many people chose each answer, the percentage and a small bar. It updates automatically as responses come in. You can make charts from either tab with **Insert → Chart**.

## Changing the questions or the text

- **Questions and answers** are in two places that must stay identical: `assets/js/questions.js` (what people see) and the `QUESTIONS` list in `apps-script/Code.gs` (the column headers and the answer text written to the sheet). After changing `Code.gs`, deploy a new version (see step 1) and run `setup` again.
- **Page text** (welcome, research objective, thank-you message) is in `index.html`.
- **Colours and fonts** are defined at the top of `assets/css/styles.css`.

## Privacy

- The survey asks for no names, emails or contact details. Each response gets only a random ID.
- Answers in progress are kept only in the person's own browser until they press **Submit**.
- **Keep the spreadsheet private.** In Google Sheets click **Share** and set *General access* to **Restricted**. If the sheet is shared as "Anyone with the link", anyone who gets hold of the link can read every response. The survey keeps working when it is restricted, because the script writes to the sheet as you.
- This repository holds no spreadsheet ID or link: the script finds its spreadsheet by itself.
- The participants are aged 10–20, so check whether your school or project needs parental consent for younger participants.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| Yellow "Preview mode" strip | `scriptUrl` in `assets/js/config.js` is empty, or the change hasn't been published yet. GitHub Pages takes a minute or two to update. |
| "We couldn't send your answers" when submitting | Open your Web app URL in a browser. If it doesn't show the "connector is running" message, check that the deployment's **Who has access** is set to **Anyone**. |
| Google says "Sorry, unable to open the file" at the Web app URL | You may be signed in to several Google accounts. Open the URL in a private/incognito window. |
| "Who has access: Anyone" isn't offered | School or work Google accounts sometimes block it. Use a personal Gmail account that owns (or can edit) the spreadsheet to create the script. |
| The Web app URL says "No spreadsheet found" | The script was created at script.google.com instead of from the sheet. Either create it from the sheet (Extensions → Apps Script), or put the sheet's ID in `SPREADSHEET_ID` at the top of the script, then deploy a new version. |
| Edited `Code.gs` but nothing changed | Deploy a **new version** of the existing deployment (see the note in step 1). |
| A column was renamed or moved by hand | That's fine. The script finds each column by its header and re-adds any column that's missing. |
