/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Beagle Ride DND - Procedural Audio DSP Waveform Synthesis in ISO C99
 */

#include "engine.h"
#include <math.h>

#define PI_CONST 3.14159265358979323846f

float synthesize_sine_sample(float frequency, float sample_rate, uint32_t sample_index) {
    float t = (float)sample_index / sample_rate;
    return sinf(2.0f * PI_CONST * frequency * t);
}

float synthesize_square_sample(float frequency, float sample_rate, uint32_t sample_index, int harmonics) {
    float t = (float)sample_index / sample_rate;
    float sample = 0.0f;
    for (int k = 1; k <= harmonics; k += 2) {
        sample += sinf(2.0f * PI_CONST * (float)k * frequency * t) / (float)k;
    }
    return (4.0f / PI_CONST) * sample;
}

void dc_block_soft_limit_f32(
    float *samples,
    uint32_t sample_count,
    float gain,
    float r_coeff,
    float *state_x1,
    float *state_y1
) {
    if (!samples || sample_count == 0 || !state_x1 || !state_y1) return;
    float x1 = *state_x1;
    float y1 = *state_y1;
    for (uint32_t i = 0; i < sample_count; i++) {
        float x = samples[i];
        float y = (x - x1) + r_coeff * y1;
        x1 = x;
        y1 = y;
        float scaled = y * gain;
        float abs_s = fabsf(scaled);
        if (abs_s > 1.0f) {
            scaled = (scaled / (1.0f + abs_s)) * 1.5f;
            if (scaled > 1.0f) scaled = 1.0f;
            if (scaled < -1.0f) scaled = -1.0f;
        }
        samples[i] = scaled;
    }
    *state_x1 = x1;
    *state_y1 = y1;
}
