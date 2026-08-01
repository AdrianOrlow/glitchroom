import { expect, type Page, test } from "@playwright/test";
import { DROP_ZONE_INPUT_TEST_ID } from "@/components/darkroom/DropZone/DropZone.constants";
import {
  EXPORT_BAR_TEST_ID,
  EXPORT_BUTTON_TEST_ID,
  EXPORT_STATS_TEST_ID,
} from "@/components/darkroom/ExportBar/ExportBar.constants";
import { PIPELINE_EDITOR_TEST_ID } from "@/components/darkroom/PipelineEditor/PipelineEditor.constants";
import {
  STEP_CARD_TEST_ID,
  STEP_EXPAND_TEST_ID,
} from "@/components/darkroom/PipelineEditor/PipelineStepCard/PipelineStepCard.constants";
import {
  PREVIEW_CANVAS_TEST_ID,
  PREVIEW_COMPARE_TEST_ID,
  PREVIEW_REMOVE_TEST_ID,
  PREVIEW_ZOOM_RESET_TEST_ID,
} from "@/components/darkroom/PreviewCanvas/PreviewCanvas.constants";
import { SLIDER_TEST_ID } from "@/components/shared/Slider/Slider.constants";
import { createFixtureJpeg } from "@/utils/jpeg/createFixtureJpeg";

const loadFixtureJpeg = async (page: Page) => {
  const fixture = createFixtureJpeg({
    width: 256,
    height: 192,
    seed: "e2e",
  });

  await page.getByTestId(DROP_ZONE_INPUT_TEST_ID).setInputFiles({
    name: "frame.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(fixture.bytes),
  });
};

const addOperation = (page: Page, kind: string) =>
  page.locator(`[data-kind="${kind}"]`).click();

test.describe("developing a JPEG", () => {
  test("given no file is loaded, only the drop zone is shown", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.getByTestId(DROP_ZONE_INPUT_TEST_ID)).toBeAttached();
    await expect(page.getByTestId(EXPORT_BAR_TEST_ID)).toBeHidden();
    await expect(page.getByTestId(PIPELINE_EDITOR_TEST_ID)).toBeHidden();
  });

  test("when a JPEG is loaded, the tool and its sidebar appear", async ({
    page,
  }) => {
    await page.goto("/");
    await loadFixtureJpeg(page);

    await expect(page.getByTestId(EXPORT_BAR_TEST_ID)).toBeVisible();
    await expect(page.getByTestId(PIPELINE_EDITOR_TEST_ID)).toBeVisible();
    await expect(page.getByTestId(EXPORT_STATS_TEST_ID)).toContainText(
      "256×192",
    );
  });

  test("when operations are added, they appear in the pipeline in order", async ({
    page,
  }) => {
    await page.goto("/");
    await loadFixtureJpeg(page);

    await addOperation(page, "jpeg.restart");
    await addOperation(page, "jpeg.byteMutation");

    const cards = page.getByTestId(STEP_CARD_TEST_ID);

    await expect(cards).toHaveCount(2);
    await expect(cards.first()).toContainText("Restart bands");
    await expect(cards.last()).toContainText("Corruption events");
  });

  test("when the preview is inspected, comparison is momentary and a selected area can be reset", async ({
    page,
  }) => {
    await page.goto("/");
    await loadFixtureJpeg(page);

    const compare = page.getByTestId(PREVIEW_COMPARE_TEST_ID);
    await compare.dispatchEvent("pointerdown", { pointerId: 1 });
    await expect(compare).toHaveAttribute("aria-pressed", "true");
    await compare.dispatchEvent("pointerup", { pointerId: 1 });
    await expect(compare).toHaveAttribute("aria-pressed", "false");

    const canvas = page.getByTestId(PREVIEW_CANVAS_TEST_ID);
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    await page.mouse.move(box!.x + 20, box!.y + 20);
    await page.mouse.down();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.up();

    const reset = page.getByTestId(PREVIEW_ZOOM_RESET_TEST_ID);
    await expect(reset).toBeEnabled();
    await reset.click();
    await expect(reset).toBeDisabled();
  });

  test("when the photograph is removed, the tool returns to the drop zone", async ({
    page,
  }) => {
    await page.goto("/");
    await loadFixtureJpeg(page);

    await expect(page.getByTestId(EXPORT_BAR_TEST_ID)).toBeVisible();
    await page.getByTestId(PREVIEW_REMOVE_TEST_ID).click();

    await expect(page.getByTestId(EXPORT_BAR_TEST_ID)).toBeHidden();
    await expect(page.getByTestId(PIPELINE_EDITOR_TEST_ID)).toBeHidden();
    await expect(page.getByTestId(DROP_ZONE_INPUT_TEST_ID)).toBeAttached();
  });

  test("when the mutation is pushed to its maximum, the tool survives it", async ({
    page,
  }) => {
    const pageErrors: Error[] = [];
    page.on("pageerror", (error) => pageErrors.push(error));

    await page.goto("/");
    await loadFixtureJpeg(page);
    await addOperation(page, "jpeg.byteMutation");

    await page.getByTestId(STEP_EXPAND_TEST_ID).first().click();
    await page.getByTestId(SLIDER_TEST_ID).first().fill("64");
    await expect(page.getByTestId(EXPORT_STATS_TEST_ID)).toBeVisible();

    await expect(page.getByTestId(EXPORT_BUTTON_TEST_ID)).toBeEnabled();
    expect(pageErrors).toEqual([]);

    await addOperation(page, "jpeg.restart");
    await expect(page.getByTestId(STEP_CARD_TEST_ID)).toHaveCount(2);
  });

  test("when export is pressed, the developed file is downloaded", async ({
    page,
  }) => {
    await page.goto("/");
    await loadFixtureJpeg(page);
    await addOperation(page, "jpeg.restart");

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByTestId(EXPORT_BUTTON_TEST_ID).click(),
    ]);

    expect(download.suggestedFilename()).toBe("frame-glitchroom-safe.png");
  });
});
