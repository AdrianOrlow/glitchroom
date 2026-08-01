import { expect, type Page, test } from "@playwright/test";
import { DROP_ZONE_INPUT_TEST_ID } from "@/components/darkroom/DropZone/DropZone.constants";
import {
  MASK_ADD_TEST_ID,
  MASK_DRAW_TEST_ID,
  MASK_EDITOR_TEST_ID,
  MASK_EMPTY_TEST_ID,
  MASK_REMOVE_TEST_ID,
  MASK_ROW_TEST_ID,
  MASK_SUMMARY_TEST_ID,
} from "@/components/darkroom/MaskEditor/MaskEditor.constants";
import {
  STEP_EXPAND_TEST_ID,
  STEP_MASK_BADGE_TEST_ID,
} from "@/components/darkroom/PipelineEditor/PipelineStepCard/PipelineStepCard.constants";
import {
  PREVIEW_CANVAS_TEST_ID,
  PREVIEW_MASK_HINT_TEST_ID,
  PREVIEW_MASK_TEST_ID,
} from "@/components/darkroom/PreviewCanvas/PreviewCanvas.constants";
import { createFixtureJpeg } from "@/utils/jpeg/createFixtureJpeg";

const loadFixtureJpeg = async (page: Page) => {
  const fixture = createFixtureJpeg({ width: 640, height: 416, seed: "e2e" });

  await page.getByTestId(DROP_ZONE_INPUT_TEST_ID).setInputFiles({
    name: "frame.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(fixture.bytes),
  });
};

const addOperation = (page: Page, kind: string) =>
  page.locator(`[data-kind="${kind}"]`).click();

const dragOnCanvas = async (page: Page) => {
  const box = await page.getByTestId(PREVIEW_CANVAS_TEST_ID).boundingBox();
  expect(box).not.toBeNull();

  await page.mouse.move(box!.x + box!.width * 0.2, box!.y + box!.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width * 0.7, box!.y + box!.height * 0.7);
  await page.mouse.up();
};

test.describe("masking part of a photograph", () => {
  test("given a JPEG is open, the regions section says the whole frame is in play", async ({
    page,
  }) => {
    await page.goto("/");
    await loadFixtureJpeg(page);

    await expect(page.getByTestId(MASK_EDITOR_TEST_ID)).toBeVisible();
    await expect(page.getByTestId(MASK_EMPTY_TEST_ID)).toContainText(
      /no regions/i,
    );
    await expect(page.getByTestId(MASK_EDITOR_TEST_ID)).toContainText(
      /whole frame/i,
    );
  });

  test("when a mask is added, it is armed for drawing and outlined on the photograph", async ({
    page,
  }) => {
    await page.goto("/");
    await loadFixtureJpeg(page);

    await page.getByTestId(MASK_ADD_TEST_ID).click();

    await expect(page.getByTestId(MASK_ROW_TEST_ID)).toHaveCount(1);
    await expect(page.getByTestId(PREVIEW_MASK_HINT_TEST_ID)).toBeVisible();
    await expect(page.getByTestId(PREVIEW_MASK_TEST_ID)).toBeVisible();
  });

  test("when a region is dragged on the photograph, the mask follows it and disarms", async ({
    page,
  }) => {
    await page.goto("/");
    await loadFixtureJpeg(page);

    await page.getByTestId(MASK_ADD_TEST_ID).click();
    await dragOnCanvas(page);

    await expect(page.getByTestId(PREVIEW_MASK_HINT_TEST_ID)).toBeHidden();
    await expect(page.getByTestId(MASK_DRAW_TEST_ID)).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(page.getByTestId(PREVIEW_MASK_TEST_ID)).toBeVisible();
  });

  test("when a step is confined to a mask, the step names it and the mask counts it", async ({
    page,
  }) => {
    const pageErrors: Error[] = [];
    page.on("pageerror", (error) => pageErrors.push(error));

    await page.goto("/");
    await loadFixtureJpeg(page);

    await page.getByTestId(MASK_ADD_TEST_ID).click();
    await dragOnCanvas(page);
    await addOperation(page, "block.xor");

    await page.getByTestId(STEP_EXPAND_TEST_ID).first().click();
    await page.getByLabel("Region", { exact: true }).selectOption({ index: 1 });

    await expect(page.getByTestId(STEP_MASK_BADGE_TEST_ID)).toContainText(
      "Region 1",
    );
    expect(pageErrors).toEqual([]);
  });

  test("when a region is set to protect, it says so plainly", async ({
    page,
  }) => {
    await page.goto("/");
    await loadFixtureJpeg(page);

    await page.getByTestId(MASK_ADD_TEST_ID).click();

    await expect(page.getByTestId(MASK_SUMMARY_TEST_ID)).toContainText(
      /work only inside this region/i,
    );

    await page.getByLabel("Effect").selectOption("protect");
    await page.getByLabel("Applies to").selectOption("all");

    await expect(page.getByTestId(MASK_SUMMARY_TEST_ID)).toContainText(
      /nothing in the recipe can touch this region/i,
    );
  });

  test("when a mask is removed, the step it confined goes back to the whole frame", async ({
    page,
  }) => {
    await page.goto("/");
    await loadFixtureJpeg(page);

    await page.getByTestId(MASK_ADD_TEST_ID).click();
    await dragOnCanvas(page);
    await addOperation(page, "block.xor");

    await page.getByTestId(STEP_EXPAND_TEST_ID).first().click();
    await page.getByLabel("Region", { exact: true }).selectOption({ index: 1 });
    await expect(page.getByTestId(STEP_MASK_BADGE_TEST_ID)).toBeVisible();

    await page.getByTestId(MASK_REMOVE_TEST_ID).click();

    await expect(page.getByTestId(MASK_ROW_TEST_ID)).toHaveCount(0);
    await expect(page.getByTestId(STEP_MASK_BADGE_TEST_ID)).toBeHidden();
  });
});
