/**
 * @file Utility functions shared by the timeline and the plugin.
 * @see https://github.com/Brain-Development-and-Disorders-Lab/task_rdk/blob/main/src/functions.ts
 * @author Henry Burgess <henry.burgess@wustl.edu>
 */

/**
 * Compute the scaling factor applied to the stimulus size.
 *
 * The factor is the ratio of the browser window's outer height to its inner
 * height, multiplied by 0.8. Browser toolbars make the ratio larger than 1, so
 * the factor is about 0.8 in fullscreen and larger in a normal window.
 * @return {number} Scaling factor
 */
export const scaling = (): number => {
  if (window !== undefined) {
    return (window.outerHeight / window.innerHeight) * 0.8;
  } else {
    return 1.0;
  }
};
