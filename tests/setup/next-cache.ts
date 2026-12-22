/** Thay "next/cache" khi chạy test (ngoài Next.js runtime): các hàm không làm gì */
const noop = (): void => {};
export const cacheTag = noop;
export const cacheLife = noop;
export const revalidateTag = noop;
export const updateTag = noop;
export const revalidatePath = noop;
export const io = async (): Promise<void> => {};
