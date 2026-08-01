import { expect, type Page, test } from "@playwright/test";
import { DROP_ZONE_INPUT_TEST_ID } from "@/components/darkroom/DropZone/DropZone.constants";
import { STEP_CARD_TEST_ID } from "@/components/darkroom/PipelineEditor/PipelineStepCard/PipelineStepCard.constants";
import {
  PRESET_BAR_TEST_ID,
  PRESET_CHANGE_TEST_ID,
  PRESET_ERROR_TEST_ID,
  PRESET_EXPORT_TEST_ID,
  PRESET_OPTION_TEST_ID,
} from "@/components/darkroom/PresetBar/PresetBar.constants";
import { SEED_INPUT_TEST_ID } from "@/components/darkroom/SeedField/SeedField.constants";
import { createFixtureJpeg } from "@/utils/jpeg/createFixtureJpeg";

const loadFixtureJpeg = async (page: Page) => {
  const fixture = createFixtureJpeg({ width: 256, height: 192, seed: "e2e" });

  await page.getByTestId(DROP_ZONE_INPUT_TEST_ID).setInputFiles({
    name: "frame.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(fixture.bytes),
  });
};

const openTool = async (page: Page) => {
  await page.goto("/");
  await loadFixtureJpeg(page);
};

const showPresetBrowser = async (page: Page) => {
  const summary = page.locator(`[data-testid="${PRESET_BAR_TEST_ID}"] summary`);
  const isOpen = await summary.evaluate(
    (element) => (element.parentElement as HTMLDetailsElement).open,
  );

  if (!isOpen) {
    await summary.click();
  }

  await page.getByTestId(PRESET_CHANGE_TEST_ID).click();
};

const openPresetBrowser = async (page: Page) => {
  await openTool(page);
  await showPresetBrowser(page);
};

test.describe("presets", () => {
  test("the presets shipped in the repository are offered", async ({
    page,
  }) => {
    await openPresetBrowser(page);

    const options = page.getByTestId(PRESET_OPTION_TEST_ID);

    await expect(options).toHaveCount(12);
    await expect(options.first()).toContainText("Banded shear");
  });

  test("when a preset is applied, it replaces the pipeline and the seed", async ({
    page,
  }) => {
    await openPresetBrowser(page);

    await page.locator('[data-preset="torn-frame"]').click();

    await expect(page.getByTestId(SEED_INPUT_TEST_ID)).toHaveValue(
      "torn-frame",
    );
    await expect(page.getByTestId(STEP_CARD_TEST_ID)).toHaveCount(3);
  });

  test("when the current pipeline is exported, it downloads as a preset file", async ({
    page,
  }) => {
    await openPresetBrowser(page);

    const card = page
      .locator("li")
      .filter({ has: page.locator('[data-preset="banded-shear"]') });

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      card.getByTestId(PRESET_EXPORT_TEST_ID).click(),
    ]);

    expect(download.suggestedFilename()).toBe("banded-shear.json");
  });

  test("when a file that is not a preset is imported, it is refused with a reason", async ({
    page,
  }) => {
    await openTool(page);

    await page.locator('input[type="file"][accept*="json"]').setInputFiles({
      name: "notes.json",
      mimeType: "application/json",
      buffer: Buffer.from('{"hello":"world"}'),
    });

    await expect(page.getByTestId(PRESET_ERROR_TEST_ID)).toContainText(
      "notes.json is not a valid glitchroom preset",
    );
    await expect(page.getByTestId(STEP_CARD_TEST_ID)).toHaveCount(0);
  });

  test("when a valid preset file is imported, it is applied", async ({
    page,
  }) => {
    await openTool(page);

    const preset = {
      id: "imported",
      name: "Imported",
      pipeline: {
        version: 1,
        seed: "imported-seed",
        source: "jpeg",
        demosaic: 3,
        steps: [
          {
            id: "jpeg.restart-1",
            kind: "jpeg.restart",
            enabled: true,
            params: { intervalMcu: 12 },
          },
        ],
      },
    };

    await page.locator('input[type="file"][accept*="json"]').setInputFiles({
      name: "imported.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(preset)),
    });

    await expect(page.getByTestId(SEED_INPUT_TEST_ID)).toHaveValue(
      "imported-seed",
    );
    await expect(page.getByTestId(STEP_CARD_TEST_ID)).toHaveCount(1);
  });

  test("when a new seed is drawn, it replaces the old one", async ({
    page,
  }) => {
    await openPresetBrowser(page);
    await page.locator('[data-preset="weave"]').click();

    await expect(page.getByTestId(SEED_INPUT_TEST_ID)).toHaveValue("weave");

    await page.getByRole("button", { name: "Draw a new seed" }).click();

    await expect(page.getByTestId(SEED_INPUT_TEST_ID)).not.toHaveValue("weave");
  });
});
