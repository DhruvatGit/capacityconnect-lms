export function isCourseOwnedByUser(course, user) {
  if (!course || !user) return false;

  const currentUserId = String(user.id || user._id || user.userId || '').trim();
  const currentUserEmail = String(user.email || '').trim().toLowerCase();

  const courseOwnerId = String(
    course.instructorId?._id ||
      course.instructorId?.id ||
      course.instructorId ||
      course.userId?._id ||
      course.userId ||
      ''
  ).trim();

  const courseOwnerEmail = String(
    course.instructorEmail || course.instructorId?.email || ''
  )
    .trim()
    .toLowerCase();

  if (currentUserId && courseOwnerId) {
    return courseOwnerId === currentUserId;
  }

  if (currentUserEmail && courseOwnerEmail) {
    return courseOwnerEmail === currentUserEmail;
  }

  return false;
}
