import { PostType, type Post } from "@prisma/client";

import { prisma } from "@/lib/prisma";

/** Moves a post to the trash (restorable in /admin/trash) and closes the gap it leaves in the home page order. */
export async function trashPost(post: Post) {
  await prisma.$transaction([
    prisma.post.update({ where: { id: post.id }, data: { deletedAt: new Date(), isPinned: false, pinnedOrder: null } }),
    ...(post.isPinned && post.pinnedOrder !== null
      ? [prisma.post.updateMany({ where: { type: PostType.PROJECT, isPinned: true, pinnedOrder: { gt: post.pinnedOrder } }, data: { pinnedOrder: { decrement: 1 } } })]
      : []),
  ]);
}
