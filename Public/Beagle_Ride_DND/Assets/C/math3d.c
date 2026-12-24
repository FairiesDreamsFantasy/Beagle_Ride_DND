/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Beagle Ride DND - Fixed-Point 3D Mathematics Implementation in ISO C99
 */

#include "engine.h"
#include <math.h>

Vector3Fixed project_point_3d(Vector3Fixed point, int32_t focal_length, int32_t cx, int32_t cy) {
    Vector3Fixed result;
    int32_t depth = point.z + FLOAT_TO_FIXED(500.0f);
    
    if (depth <= FLOAT_TO_FIXED(0.1f)) {
        result.x = 0;
        result.y = 0;
        result.z = 0;
        return result;
    }

    int32_t scale = ((int64_t)focal_length << FIXED_SHIFT) / depth;
    result.x = cx + FIXED_MULT(point.x, scale);
    result.y = cy + FIXED_MULT(point.y, scale);
    result.z = depth;
    return result;
}

Vector3Fixed rotate_y_3d(Vector3Fixed point, int32_t angle_degrees) {
    Vector3Fixed result;
    float rad = (float)angle_degrees * 3.14159265358979323846f / 180.0f;
    int32_t cos_val = FLOAT_TO_FIXED(cosf(rad));
    int32_t sin_val = FLOAT_TO_FIXED(sinf(rad));

    result.x = FIXED_MULT(point.x, cos_val) + FIXED_MULT(point.z, sin_val);
    result.y = point.y;
    result.z = -FIXED_MULT(point.x, sin_val) + FIXED_MULT(point.z, cos_val);
    return result;
}

int32_t spatial_bucket_i32(float coord_ft, float inv_bucket_size) {
    return (int32_t)floorf(coord_ft * inv_bucket_size);
}

float trapezoidal_pos_f32(float pos, float vel, float next_vel, float dt_scale) {
    return pos + (vel + next_vel) * 0.5f * dt_scale;
}

void apply_row_fog_abgr32(
    uint32_t *row_pixels,
    uint32_t pixel_count,
    uint32_t fog_vis_256,
    uint32_t fog_r_weighted,
    uint32_t fog_g_weighted,
    uint32_t fog_b_weighted
) {
    if (!row_pixels || pixel_count == 0) return;
    for (uint32_t i = 0; i < pixel_count; i++) {
        uint32_t px = row_pixels[i];
        uint32_t r = (((px & 0xFFu) * fog_vis_256 + fog_r_weighted) >> 8) & 0xFFu;
        uint32_t g = ((((px >> 8) & 0xFFu) * fog_vis_256 + fog_g_weighted) >> 8) & 0xFFu;
        uint32_t b = ((((px >> 16) & 0xFFu) * fog_vis_256 + fog_b_weighted) >> 8) & 0xFFu;
        row_pixels[i] = 0xFF000000u | (b << 16) | (g << 8) | r;
    }
}
