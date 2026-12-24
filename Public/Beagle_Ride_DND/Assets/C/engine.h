/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Beagle Ride DND - High-Performance Standalone C Engine Definitions
 */

#ifndef BEAGLE_RIDE_DND_ENGINE_H
#define BEAGLE_RIDE_DND_ENGINE_H

#include <stdint.h>
#include <stdbool.h>

#define FIXED_SHIFT 16
#define FIXED_ONE (1 << FIXED_SHIFT)
#define FLOAT_TO_FIXED(f) ((int32_t)((f) * FIXED_ONE))
#define FIXED_TO_FLOAT(x) (((float)(x)) / FIXED_ONE)
#define FIXED_MULT(a, b) (((int64_t)(a) * (b)) >> FIXED_SHIFT)

/* Room Measurements (Feet) */
#define ROOM_FOYER_WIDTH 800
#define ROOM_FOYER_HEIGHT 800
#define ROOM_PORCH_WIDTH 800
#define ROOM_PORCH_HEIGHT 200
#define ROOM_GARDEN_WIDTH 800
#define ROOM_GARDEN_HEIGHT 800
#define ROOM_TEMPLE_WIDTH 2000
#define ROOM_TEMPLE_HEIGHT 2000
#define TEMPLE_CELL_PITCH_FT 9
#define TEMPLE_MAZE_SIZE (ROOM_TEMPLE_WIDTH / TEMPLE_CELL_PITCH_FT)
#define TEMPLE_MAZE_EXTENT_FT (TEMPLE_MAZE_SIZE * TEMPLE_CELL_PITCH_FT)
#define SPATIAL_HASH_BUCKET_SIZE 40
#define WALL_MARGIN_FEET 12
#define VIEWPORT_FOV_SCALE 130

typedef struct {
    int32_t x;
    int32_t y;
    int32_t z;
} Vector3Fixed;

typedef struct {
    int32_t x;
    int32_t y;
    int32_t angle;
    int32_t speed;
} CanineKinematics;

/* 3D Math & Raster Pipeline (WASM Parity) */
Vector3Fixed project_point_3d(Vector3Fixed point, int32_t focal_length, int32_t cx, int32_t cy);
Vector3Fixed rotate_y_3d(Vector3Fixed point, int32_t angle_degrees);
int32_t spatial_bucket_i32(float coord_ft, float inv_bucket_size);
float trapezoidal_pos_f32(float pos, float vel, float next_vel, float dt_scale);
void apply_row_fog_abgr32(
    uint32_t *row_pixels,
    uint32_t pixel_count,
    uint32_t fog_vis_256,
    uint32_t fog_r_weighted,
    uint32_t fog_g_weighted,
    uint32_t fog_b_weighted
);

/* Audio DSP Pipeline (WASM Parity) */
float synthesize_sine_sample(float frequency, float sample_rate, uint32_t sample_index);
float synthesize_square_sample(float frequency, float sample_rate, uint32_t sample_index, int harmonics);
void dc_block_soft_limit_f32(
    float *samples,
    uint32_t sample_count,
    float gain,
    float r_coeff,
    float *state_x1,
    float *state_y1
);

#endif /* BEAGLE_RIDE_DND_ENGINE_H */
