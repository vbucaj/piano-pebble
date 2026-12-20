// PianoPebble addition to homr-ts, AGPL-3.0 with the homr app permission.
import { Note, type MultiStaff } from "./detect/model";

// The segmentation canvas is resized from a crop. Return detected noteheads
// in the input photo's pixel space. Never send the canvas or model tensors.
export function positions(
  systems: MultiStaff[],
  width: number,
  height: number,
  crop: { x: number; y: number; width: number; height: number },
) {
  const sx = crop.width / width,
    sy = crop.height / height;
  return systems.map((system) =>
    system.staffs.map((staff) => ({
      top: Math.round(staff.minY * sy + crop.y),
      bottom: Math.round(staff.maxY * sy + crop.y),
      space: Math.max(1, Math.round(staff.averageUnitSize * sy)),
      notes: staff.symbols
        .filter((s): s is Note => s instanceof Note)
        .map((n) => [
          Math.round(n.center[0] * sx + crop.x),
          Math.round(n.center[1] * sy + crop.y),
          n.position,
        ]),
    })),
  );
}
