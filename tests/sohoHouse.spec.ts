import { test } from '@playwright/test';
import fs from 'fs';
import { parse } from 'json2csv';

const TOKEN_COUNT = 3; 

test('Login and extract multiple reCAPTCHA tokens', async ({ browser }) => {
  test.setTimeout(15 * 60 * 1000); // allow more time for multiple captcha solves

  const tokens: { recaptcha_token: string; timestamp: string }[] = [];

  for (let i = 0; i < TOKEN_COUNT; i++) {
    console.log(`Starting iteration ${i + 1}/${TOKEN_COUNT}`);

    const context = await browser.newContext();
    const page = await context.newPage();

    await page.goto(
      'https://identity.sohohouse.com/sessions/new?prefers_password=true',
      { waitUntil: 'networkidle' }
    );

    console.log("Page loaded. Fill email/password & solve reCAPTCHA manually.");

    await page.fill('#session_email', 'User Email Id');
    await page.fill('#session_password', 'User Password');
    await page.getByRole('button', { name: 'Continue' }).click();

    // Wait for manual CAPTCHA solve
    await page.pause();

    //Extract reCAPTCHA token (unwrap string from JSHandle)
    const recaptchaHandle = await page.waitForFunction(() => {
      const el = document.querySelector(
        'textarea[name="g-recaptcha-response"]'
      ) as HTMLTextAreaElement | null;
      return el && el.value ? el.value : null;
    }, { timeout: 60_000 });

    const recaptchaToken = await recaptchaHandle.jsonValue();

    console.log("reCAPTCHA token:", recaptchaToken);

    //Ensure token is not null
if (recaptchaToken) {
  const jsonData = {
    recaptcha_token: recaptchaToken,
    timestamp: new Date().toISOString()
  };

  fs.writeFileSync('recaptcha.json', JSON.stringify(jsonData, null, 2));
  console.log("Token saved to recaptcha.json");

  // Save token to CSV (collect all tokens in array)
  tokens.push(jsonData);
} else {
  console.error("reCAPTCHA token was null, skipping this iteration.");
}

    await page.getByRole('button', { name: 'Sign out' }).click();

    await context.close();
  }

  //Save all tokens to recaptcha.csv once loop finishes
  const csv = parse(tokens);
  fs.writeFileSync('recaptcha.csv', csv);
  console.log(`${tokens.length} tokens saved to recaptcha.csv`);
});
