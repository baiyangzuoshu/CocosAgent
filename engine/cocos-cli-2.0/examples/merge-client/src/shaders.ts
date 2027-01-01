// 由 port/effects.cjs 从原始 .effect 生成。
export const shaders = {
  "BundleDWCSZ/shader/CloudFog.effect": {
    "vert": "precision highp float;\r\n  uniform mat4 cc_matViewProj;\r\n  uniform mat4 cc_matWorld;\r\n  attribute vec2 a_position;\r\n  attribute vec2 a_uv0;\r\n  attribute vec4 a_color;\r\n  varying vec2 v_uv0;\r\n  varying vec4 v_color;\r\n  void main () {\r\n    vec4 pos = vec4(a_position, 0.0, 1.0);\r\n    #if CC_USE_MODEL\r\n      pos = cc_matWorld * pos;\r\n    #endif\r\n    gl_Position = cc_matViewProj * pos;\r\n    v_uv0 = a_uv0;\r\n    v_color = a_color;\r\n  }",
    "frag": "precision highp float;\r\n  varying vec2 v_uv0;\r\n  varying vec4 v_color;\r\n  uniform sampler2D texture;\r\n  uniform sampler2D fogMask;\r\n  \r\n    uniform vec4 revealGeometry;\r\n    uniform vec4 revealParams;\r\n  \r\n  float randomValue (vec2 point) {\r\n    return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);\r\n  }\r\n  float valueNoise (vec2 point) {\r\n    vec2 cell = floor(point);\r\n    vec2 local = fract(point);\r\n    local = local * local * (3.0 - 2.0 * local);\r\n    float lower = mix(randomValue(cell), randomValue(cell + vec2(1.0, 0.0)), local.x);\r\n    float upper = mix(randomValue(cell + vec2(0.0, 1.0)), randomValue(cell + vec2(1.0, 1.0)), local.x);\r\n    return mix(lower, upper, local.y);\r\n  }\r\n  float cloudNoise (vec2 point) {\r\n    return valueNoise(point * 8.0) * 0.68 + valueNoise(point * 16.0) * 0.32;\r\n  }\r\n  float cloudCoverage (vec2 offset) {\r\n    float progress = revealParams.x;\r\n    if (progress <= 0.0) return 1.0;\r\n    float distanceFromCenter = length(offset);\r\n    float radius = (revealParams.y + revealParams.z) * progress;\r\n    float noiseAmplitude = min(distanceFromCenter * 1.6, revealParams.y * progress * 0.8);\r\n    float irregularDistance = distanceFromCenter + (cloudNoise(offset) - 0.5) * noiseAmplitude;\r\n    return smoothstep(radius - revealParams.z, radius, irregularDistance);\r\n  }\r\n  void main () {\r\n    vec2 offset = (v_uv0 - revealGeometry.xy) * revealGeometry.zw;\r\n    vec4 cloud = texture2D(texture, v_uv0) * v_color;\r\n    float coverage = revealParams.w > 0.5 ? texture2D(fogMask, v_uv0).r : cloudCoverage(offset);\r\n    gl_FragColor = vec4(cloud.rgb, cloud.a * coverage);\r\n  }",
    "uniforms": [
      {
        "name": "texture",
        "type": 29
      },
      {
        "name": "fogMask",
        "type": 29
      },
      {
        "name": "revealGeometry",
        "type": 16
      },
      {
        "name": "revealParams",
        "type": 16
      }
    ]
  },
  "BundleDWCSZ/shader/MainEnvironment.effect": {
    "vert": "precision highp float;\r\n  uniform mat4 cc_matViewProj;\r\n  attribute vec2 a_uv0;\r\n  attribute vec4 a_color;\r\n  varying vec2 v_uv0;\r\n  varying vec4 v_color;\r\n  \r\n    uniform vec4 dayRect;\r\n  \r\n  void main () {\r\n    // MapWorld supplies the draw order and mask, not the scroll or pinch transform.\r\n    vec2 pos = mix(dayRect.xy, dayRect.zw, vec2(a_uv0.x, 1.0 - a_uv0.y));\r\n    gl_Position = cc_matViewProj * vec4(pos, 0.0, 1.0);\r\n    v_uv0 = a_uv0;\r\n    v_color = a_color;\r\n  }",
    "frag": "precision highp float;\r\n  uniform vec4 cc_time;\r\n  varying vec2 v_uv0;\r\n  varying vec4 v_color;\r\n  uniform sampler2D texture;\r\n  \r\n    uniform vec4 dayWeights;\r\n    uniform vec4 viewParams;\r\n    uniform vec4 lightParams; // overall, dawn, dusk, night\r\n    uniform vec4 rainParams;  // shade, opacity, density, speed\r\n    uniform vec4 dawnColor;\r\n    uniform vec4 duskColor;\r\n    uniform vec4 nightColor;\r\n    uniform vec4 rainColor;\r\n    uniform vec4 dawnLight;   // xy: UV center, z: falloff (0 disables halo), w: mist\r\n    uniform vec4 duskLight;\r\n    uniform vec4 nightLight;\r\n    uniform vec4 rainShape;   // length, width, horizontal shear\r\n  \r\n\r\n  vec4 wash (vec3 color, float opacity) {\r\n    return vec4(color * opacity, opacity);\r\n  }\r\n\r\n  float halo (vec4 light) {\r\n    if (light.z <= 0.0) return 0.0;\r\n    vec2 delta = (v_uv0 - light.xy) * viewParams.xy;\r\n    return 1.0 / (1.0 + light.z * dot(delta, delta));\r\n  }\r\n\r\n  float hash (vec2 p) {\r\n    vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));\r\n    q += dot(q, q.yzx + 33.33);\r\n    return fract((q.x + q.y) * q.z);\r\n  }\r\n\r\n  float streaks (vec2 p, float time) {\r\n    vec2 grid = p * vec2(31.0 * rainParams.z, 5.0);\r\n    float lane = hash(vec2(floor(grid.x), 7.0));\r\n    grid.y += lane * 31.0 - time * (0.8 + 0.4 * lane);\r\n    float seed = hash(floor(grid));\r\n    vec2 local = fract(grid);\r\n    float offset = abs(local.x - (0.12 + 0.76 * seed));\r\n    float width = 1.0 - smoothstep(0.0, 0.055 * rainParams.z * rainShape.y, offset);\r\n    float lengthY = (0.12 + 0.16 * lane) * rainShape.x;\r\n    float fade = smoothstep(0.0, lengthY, local.y) * (1.0 - smoothstep(lengthY, lengthY + 0.035, local.y));\r\n    return width * fade * (0.36 + 0.64 * seed);\r\n  }\r\n\r\n  void main () {\r\n    vec4 film = vec4(0.0);\r\n    float y = v_uv0.y;\r\n    float rain = dayWeights.w;\r\n    float quality = viewParams.z;\r\n    if (dayWeights.x > 0.0) {\r\n      float glow = halo(dawnLight);\r\n      vec3 tint = mix(dawnColor.rgb, vec3(0.84, 0.81, 0.97), y);\r\n      float mist = 0.0;\r\n      if (quality > 0.5 && dawnLight.w > 0.0) {\r\n        vec2 p = v_uv0 * viewParams.xy;\r\n        float drift = sin(p.x * 4.0 + cc_time.x * 0.16) + sin(p.x * 7.0 - cc_time.x * 0.11);\r\n        mist = 0.055 * dawnLight.w * smoothstep(-0.7, 1.0, sin(p.y * 9.0 + drift)) * smoothstep(0.15, 0.8, y);\r\n      }\r\n      film += dayWeights.x * lightParams.y * wash(mix(tint, vec3(1.0, 0.93, 0.71), glow), 0.13 + 0.22 * glow + mist);\r\n    }\r\n    if (dayWeights.y > 0.0) {\r\n      float glow = halo(duskLight);\r\n      vec3 dusk = mix(duskColor.rgb, vec3(0.42, 0.18, 0.45), smoothstep(0.08, 0.95, y));\r\n      film += dayWeights.y * lightParams.z * wash(mix(dusk, vec3(1.0, 0.68, 0.27), glow), 0.32 + 0.14 * glow);\r\n    }\r\n    if (dayWeights.z > 0.0) {\r\n      float moon = halo(nightLight);\r\n      vec3 night = mix(nightColor.rgb, vec3(0.24, 0.32, 0.54), moon);\r\n      film += dayWeights.z * wash(night, min(1.0, lightParams.w * (0.62 - 0.15 * moon)));\r\n    }\r\n    if (rain > 0.0) {\r\n      float shade = rain * rainParams.x * (0.23 - 0.15 * dayWeights.z);\r\n      film = film * (1.0 - shade) + wash(rainColor.rgb, shade);\r\n      if (rainParams.y > 0.0 && rainParams.z > 0.0 && rainShape.x > 0.0 && rainShape.y > 0.0) {\r\n        vec2 p = v_uv0 * viewParams.xy;\r\n        p.x += p.y * rainShape.z;\r\n        float time = cc_time.x * rainParams.w;\r\n        float drops = streaks(p * (quality < 0.5 ? 0.7 : 1.0), time * 6.5);\r\n        if (quality > 1.5) drops += 0.55 * streaks(p * 1.65 + 3.71, time * 8.2);\r\n        float alpha = min(1.0, rain * drops * 0.56 * rainParams.y);\r\n        film = film * (1.0 - alpha) + wash(vec3(0.83, 0.91, 1.0), alpha);\r\n      }\r\n    }\r\n    float opacity = min(1.0, film.a * lightParams.x);\r\n    gl_FragColor = vec4(film.rgb / max(film.a, 0.0001), opacity * v_color.a * texture2D(texture, v_uv0).a);\r\n  }",
    "uniforms": [
      {
        "name": "dayRect",
        "type": 16
      },
      {
        "name": "texture",
        "type": 29
      },
      {
        "name": "dayWeights",
        "type": 16
      },
      {
        "name": "viewParams",
        "type": 16
      },
      {
        "name": "lightParams",
        "type": 16
      },
      {
        "name": "rainParams",
        "type": 16
      },
      {
        "name": "dawnColor",
        "type": 16
      },
      {
        "name": "duskColor",
        "type": 16
      },
      {
        "name": "nightColor",
        "type": 16
      },
      {
        "name": "rainColor",
        "type": 16
      },
      {
        "name": "dawnLight",
        "type": 16
      },
      {
        "name": "duskLight",
        "type": 16
      },
      {
        "name": "nightLight",
        "type": 16
      },
      {
        "name": "rainShape",
        "type": 16
      }
    ]
  }
}
