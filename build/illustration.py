"""Generate the hero drawing. Run with Python 3, no third-party packages.
assets/hero.js animates the groups named base, load, transform, extract and cubes."""
from pathlib import Path

parts = []
emit = parts.append
emit('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 500" fill="none" stroke-linejoin="round">
<defs>
  <linearGradient id="glass" x2=".78" y2="1">
    <stop stop-color="#74baff" stop-opacity=".73"/><stop offset=".26" stop-color="#123d95" stop-opacity=".91"/>
    <stop offset=".62" stop-color="#102d79" stop-opacity=".86"/><stop offset=".91" stop-color="#226bff" stop-opacity=".8"/><stop offset="1" stop-color="#87ddff"/>
  </linearGradient>
  <linearGradient id="rim">
    <stop stop-color="#a4eaff"/><stop offset=".03" stop-color="#2576ff"/><stop offset=".3" stop-color="#071d66"/>
    <stop offset=".475" stop-color="#3385ff"/><stop offset=".50" stop-color="#91e5ff"/><stop offset=".53" stop-color="#1449ca"/>
    <stop offset=".8" stop-color="#092b8a"/><stop offset=".98" stop-color="#3c97ff"/><stop offset="1" stop-color="#b8eaff"/>
  </linearGradient>
  <linearGradient id="ice" x2="0" y2="1"><stop stop-color="#f6ffff"/><stop offset="1" stop-color="#59bfff"/></linearGradient>
  <linearGradient id="left" x2=".25" y2="1"><stop stop-color="#68dfff"/><stop offset="1" stop-color="#0054f5"/></linearGradient>
  <linearGradient id="right" x2=".5" y2="1"><stop stop-color="#3f95ff"/><stop offset="1" stop-color="#062599"/></linearGradient>
  <radialGradient id="light"><stop stop-color="#7bdbff"/><stop offset=".3" stop-color="#2476ff" stop-opacity=".9"/><stop offset="1" stop-color="#1846ff" stop-opacity="0"/></radialGradient>
  <radialGradient id="fade"><stop offset=".45" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient>
  <mask id="edge"><ellipse cx="320" cy="250" rx="334" ry="245" fill="url(#fade)"/></mask>
  <pattern id="grid" width="40" height="20" patternUnits="userSpaceOnUse">
    <path d="M0 10 20 0 40 10 20 20Z" stroke="#87ccff" stroke-opacity=".36" stroke-width=".68"/>
    <circle r="1" fill="#bceaff"/>
  </pattern>
  <path id="surface" d="M-155 -4Q-163 0 -155 4L-9 77Q0 81 9 77L155 4Q163 0 155 -4L9 -77Q0 -81 -9 -77Z"/>
  <path id="side" d="M-159 0V18Q-159 20 -155 22L-9 95Q0 99 9 95L155 22Q159 20 159 18V0Q159 2 155 4L9 77Q0 81 -9 77L-155 4Q-159 2 -159 0Z"/>
  <g id="plate">
    <use href="#surface" y="21" stroke="#2583ff" stroke-width="2"/>
    <use href="#side" fill="url(#rim)" stroke="#82caff" stroke-width=".85"/>
    <use href="#side" fill="#00175c" opacity=".42"/>
    <path d="M-157 12 -8 87Q0 91 8 87L157 12" stroke="#4dc3ff"/>
    <path d="M-139 20l51 25M108 36l32 -16" stroke="#c4ffff" stroke-width="2.3"/>
    <path d="M-69 59l40 20M45 72l41 -20" stroke="#8accff" stroke-width="3.2" stroke-dasharray="2 4"/>
    <use href="#surface" fill="url(#glass)" stroke="#acf0ff" stroke-width="1.6"/>
    <use href="#surface" fill="url(#grid)"/>
    <use href="#surface" transform="scale(.92)" stroke="#87cfff" stroke-width=".7"/>
    <ellipse rx="146" ry="68" fill="url(#light)" opacity=".85"/>
  </g>
  <g id="cube" stroke="#bcf3ff" stroke-width=".9">
    <path d="M-17 0v20L0 29V9Z" fill="url(#left)"/>
    <path d="M17 0v20L0 29V9Z" fill="url(#right)"/>
    <path d="M0 -9 17 0 0 9 -17 0Z" fill="url(#ice)"/>
  </g>
  <filter id="mix" color-interpolation-filters="sRGB"><feColorMatrix type="hueRotate" values="-22"/></filter>
  <filter id="mint" color-interpolation-filters="sRGB"><feColorMatrix type="hueRotate" values="-52"/><feColorMatrix type="saturate" values=".8"/></filter>
  <g id="dot"><circle r="11" fill="url(#light)"/><circle r="2" fill="#dffaff"/></g>
</defs>
<g id="base"><ellipse cx="320" cy="270" rx="290" ry="230" fill="url(#light)" opacity=".26"/>
<g mask="url(#edge)" stroke="#478aff" stroke-width=".9">''')

# Route the input and output traces along isometric axes.
for flip in (1, -1):
    emit(f'<g transform="translate(320 0) scale({flip} 1)">')
    for i in range(8):
        x = 120 + 13 * i
        y = 370 + i * 9
        emit(f'<path opacity=".65" d="M60 {y-30}l{x-60} {(x-60)/2}h58l122 61 M50 {180-i*8}l{x-50} {-((x-50)/2)}h59l150 -75"/>')
        if i % 2 == 0:
            emit(f'<use href="#dot" x="{x+58}" y="{y-30+(x-60)/2}"/><use href="#dot" x="{x}" y="{180-i*8-(x-50)/2}"/>')
    emit('</g>')
emit('</g></g>')

# A suspended grid of records over the top plane, back to front.
records = [(320 + (2*i-row)*43, 107 + (row-2)*22 - (39 if i == row-i == 1 else 0))
           for row in range(5) for i in range(3) if 0 <= row-i <= 2]

# Data goes in blue and lands green.
for y, name, tint in ((351, 'load', ' filter="url(#mint)"'), (253, 'transform', ' filter="url(#mix)"'), (155, 'extract', '')):
    emit(f'<g id="{name}" transform="translate(320 {y})"{tint}><use href="#plate"/>')
    if y == 351:
        for i in range(3):
            emit(f'<use href="#surface" transform="translate(0 {-i*9}) scale(.64)" fill="#123394" stroke="#64d4ff" stroke-width="2"/>')
        emit('<use href="#surface" transform="translate(0 -18) scale(.64)" fill="url(#grid)"/>')
    elif y == 253:
        emit('<use href="#surface" transform="scale(.38)" fill="#091c62" stroke="#70eaff" stroke-width="3"/><use href="#surface" transform="scale(.29)" fill="url(#ice)"/>')
        for direction in (1, -1):
            for sign in (1, -1):
                emit(f'<g transform="scale({direction} {sign})" stroke="#97f3ff">')
                for i in range(4):
                    x, z = 54-12*i, 4+6*i
                    emit(f'<path d="M{x} {z}l22 11 11 -5.5 23 11"/><circle cx="{x+56}" cy="{z+16.5}" r="2"/>')
                emit('</g>')
    if y != 155:
        for x in (-130, -96, -55, -14, 14, 55, 96, 130):
            z = 80 - abs(x)/2
            emit(f'<path d="M{x} {z-9}v-92" stroke="#64cfff" stroke-dasharray="2 4" opacity=".85"/><use href="#dot" x="{x}" y="{z-9}"/>')
            emit(f'<path d="M{x} {z-18-abs(x)%37}v-17" stroke="#c3f8ff"/>')
        emit('<ellipse rx="104" ry="52" cy="-10" fill="url(#light)" opacity=".68"/>')
    else:
        for x, z in records:
            emit(f'<path d="M{x-320} {z-y}v50" stroke="#bbfaff" opacity=".9" stroke-dasharray="2 3"/>')
    emit('</g>')

emit('<g id="cubes">')
for x, y in records:
    emit(f'<use href="#cube" x="{x}" y="{y}"/>')
for x,y,k in [(232,71,.54),(393,50,.41),(295,37,.43),(418,91,.28),(258,95,.23),(363,78,.32)]:
    emit(f'<use href="#cube" transform="translate({x} {y}) scale({k})"/>')
emit('</g></svg>')
(Path(__file__).resolve().parents[1] / 'assets/pipeline.svg').write_text('\n'.join(parts)+'\n', encoding='utf-8')
