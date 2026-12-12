import { expect, it, vi } from "vitest";
import { QUESTION_API_ROUTES } from "../constants/question.constants";
import axiosInstance from "../lib/axios";
import { questionService } from "./question.service";

vi.mock("../lib/axios", () => ({
  default: { get: vi.fn() },
}));

it.each([
  ["basics", "Basic"],
  ["extra", "معلومات إضافية"],
  ["important", null],
])("places lesson facts in the requested %s tab", async (category, returnedCategory) => {
  const row = { informationID: 17, informationCategory: returnedCategory };
  vi.mocked(axiosInstance.get).mockResolvedValueOnce({
    data: { success: true, data: [row] },
  });

  await expect(questionService.getCustomizedInformation("42", category)).resolves.toEqual([
    { ...row, informationCategory: category },
  ]);
  expect(axiosInstance.get).toHaveBeenLastCalledWith(
    QUESTION_API_ROUTES.CUSTOMIZED_BY_CATEGORY_AND_LESSON,
    { params: { lessonId: "42", category } },
  );
});
