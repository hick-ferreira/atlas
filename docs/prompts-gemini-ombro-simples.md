# Prompts Gemini · ombro (versão simples, com imagem de referência)

Em vez de descrever o estilo em texto, **anexe uma imagem de referência em toda conversa** e peça "mesmo estilo".
- Alongamentos: anexe a imagem do braço cruzado (`delpos`), que já ficou boa.
- Folha de movimento: anexe o quadro de 90° que já ficou bom.
Gere **uma imagem por mensagem** e continue na mesma conversa, para o homem e a roupa não mudarem.
O que funcionou nas imagens boas: dizer para onde o homem está virado, onde ficam as mãos ("behind his back", "in front of the chest"), **uma seta só** e a frase "Only ONE coral arrow".
Se vier o braço errado, escreva: "the highlighted arm must be the man's RIGHT arm" (na vista de frente ele aparece do lado esquerdo da imagem; na vista de costas, do lado direito).

---

## 1. Alongamentos

### Mensagem inicial (cole uma vez por conversa, com a imagem de referência anexada)

```
Use the attached image as the exact style reference: same man, same grey-blue t-shirt and dark shorts, same flat cream background, same clean 2D medical illustration style, 4:3 landscape.
I will give you one pose at a time. Rules for every image:
- The man's RIGHT arm is the one shown on the LEFT side of the image in FRONT views, and on the RIGHT side of the image in BACK views (seen from behind).
- The skin of the shoulder area is translucent, showing the target muscle in coral red, bones in beige and tendons in white-gray.
- One simple coral arrow shows the direction of the stretch.
- No text, no labels, no frame.
Reply "ok" and wait for the first pose.
```

### Depois, uma mensagem por alongamento (cole só a linha)

Já feitos e importados: **C1 delpos**, **C2 delant**, **C3 dellat**.

- **C2 · delant.jpg** (feito; versão que funcionou) — `Pose: side view (profile), the man stands upright facing RIGHT. His arms are straight BEHIND his back, hands clasped together behind the lower back, arms lifted slightly backward and away from the body, chest open and pushed forward. Nothing is in front of his chest. Show the anterior deltoid and the pectoralis major in coral red. Only ONE coral arrow, behind the hands, pointing up and backward.`
- **C3 · dellat.jpg** (feito) — `Pose: back view, standing. Right arm behind the back, left hand holding the right wrist and gently pulling it to the left. Show the lateral deltoid and the shoulder blade in coral red and beige. Only ONE coral arrow, pointing left at the wrist.`
- **C4 · supra.jpg** — `Pose: back view, standing, different from the previous image. The man's right hand rests on his lower back with the right elbow bent and pointing out to the side. His left hand reaches across and holds the right ELBOW (not the wrist), gently pulling the elbow toward his left. Show the supraspinatus in coral red in the small pocket ABOVE the spine of the shoulder blade, under the trapezius, with the shoulder blade in beige. Only ONE coral arrow, at the elbow, pointing left.`
- **C5 · infra.jpg** — `Pose: front view of the man standing upright, facing the viewer. His right upper arm hangs straight down along his side with the elbow pressed against his ribs and bent exactly 90 degrees. His right forearm is horizontal, crossing in front of his STOMACH (not his chest, below chest height), palm facing down. His left hand grips the right wrist and gently pulls the forearm across toward his left hip. The right arm must NOT be raised and NOT straight. Make the skin of the right shoulder translucent, as if seen through the shoulder: show the right shoulder blade behind it in beige, with ONLY the infraspinatus in coral red (the large triangle BELOW the spine of the shoulder blade). Do not highlight the deltoid. Only ONE coral arrow, drawn on the right forearm, pointing toward his left hip. No text.`
- **C6 · redmen.jpg** — `Pose: front view, standing. Right arm straight across the chest at shoulder height, left hand holding above the elbow and pulling it to the chest, shoulder kept low. Show the teres minor along the outer edge of the shoulder blade in coral red. Arrow: arm pulled across the chest.`
- **C7 · subesc.jpg** — `Pose: front view, standing next to a door frame. Right elbow bent 90 degrees against the body, forearm resting on the door frame, body turning gently away to open the shoulder outward. Show the subscapularis (front of the shoulder blade) in coral red. Arrow: body turning away.`
- **C8 · redmai.jpg** — `Pose: back view, standing. Right arm raised with the elbow bent behind the head, left hand holding the right elbow, trunk leaning gently to the left. Show the teres major (lower outer edge of the shoulder blade) in coral red. Arrow: trunk leaning left.`
- **C9 · bic.jpg** — `Pose: side view, standing. Right arm straight and reaching back, palm flat on a wall at shoulder height with fingers pointing back, body turning gently away from the wall. Show the biceps (both heads) in coral red. Arrow: body turning away.`
- **C10 · braq.jpg** — `Pose: side view, sitting at a table. Right arm resting on the table, forearm palm down, elbow straight; left hand pressing the right hand down to bend the wrist. Show the brachialis under the biceps in coral red. Arrow: hand pressed down.`
- **C11 · corac.jpg** — `Pose: front view, standing. Right arm raised sideways at shoulder height, palm flat on a door frame, body turning gently away. Show the coracobrachialis on the inner upper arm in coral red. Arrow: body turning away.`
- **C12 · tric.jpg** — `Pose: back view, standing. Right arm raised with the elbow bent, hand touching the upper back between the shoulder blades, left hand pulling the elbow back behind the head. Show the three heads of the triceps in coral red. Arrow: elbow pulled back.`
- **C13 · pecmai.jpg** — `Pose: front three-quarter view, standing. Right forearm and hand on a door frame with the elbow at shoulder height, one step forward, chest turning gently away. Show the right pectoralis major in coral red. Arrow: chest turning away from the arm.`
- **C14 · pecmen.jpg** — `Pose: front view, standing beside a wall. Right hand and forearm on the wall slightly above shoulder height, upper body turning slowly away. Show the pectoralis minor under a translucent pectoralis major in coral red. Arrow: shoulder moving back.`
- **C15 · trapsup.jpg** — `Pose: front view, standing tall. Right arm hanging down, head tilted to the left (ear toward the left shoulder), right shoulder kept low. Show the right upper trapezius from the neck to the shoulder in coral red. Arrow: head tilting left.`
- **C16 · romb.jpg** — `Pose: back view, standing. Both arms straight in front with hands clasped, upper back rounded and shoulder blades apart. Show the rhomboids between the spine and the shoulder blades in coral red. Arrow: hands pushing forward.`
- **C17 · levesc.jpg** — `Pose: three-quarter back view, sitting. Right hand holding the edge of the chair, head turned about 45 degrees to the left with the chin down, as if looking at the left armpit. Show the right levator scapulae from the neck to the top corner of the shoulder blade in coral red. Arrow: head bending forward.`
- **C18 · lat.jpg** — `Pose: back view, standing. Right arm raised overhead with the left hand holding the right wrist, trunk leaning gently to the left, hips steady. Show the right latissimus dorsi from the waist to the armpit in coral red. Arrow: trunk leaning left.`

---

## 2. Folha de movimento (quadro a quadro, em vez de uma grade)

O Gemini erra quando pedimos 16 quadros numa folha. Peça **um quadro por mensagem**, sempre anexando o quadro de 90° que já está bom.

### Elevação lateral do braço (abdução) · salvar como `ab-000.jpg`, `ab-030.jpg`…

```
Use the attached image as the exact reference: same man, same pose of the body, same camera, same cream background, same translucent shoulder showing the muscles.
Change ONLY the man's right arm (on the left side of the image): raise it sideways to X degrees, palm down, elbow straight. 0 degrees = arm hanging at the side of the body, 90 degrees = arm horizontal.
Keep the head, body, legs, clothes and the position of the feet exactly the same. Keep the small label in the top-left corner showing "X°" in thin grey text.
```

Troque X por: **0, 30, 60, 120, 150** (o de 90 já existe). Se quiser mais suave, acrescente 15, 45, 75, 105 e 135.

### Flexão do cotovelo · salvar como `co-000.jpg`, `co-030.jpg`…

Primeiro peça o quadro de 0° (referência de estilo anexada):

```
Use the attached image as the style reference (same man, clothes, cream background, translucent skin showing the muscles).
New image: the man seen from the side (profile), standing, right arm hanging straight at the side of the body with the palm facing forward. Make the skin of the right arm translucent showing the biceps in orange, the brachialis in pink and the triceps in dark blue. Small label "0°" in thin grey text at the top-left corner. No other text.
```

Depois, anexando esse quadro de 0°, peça cada ângulo:

```
Use the attached image as the exact reference. Change ONLY the right forearm: bend the elbow to X degrees, keeping the upper arm against the body and everything else identical. Update the top-left label to "X°".
```

Troque X por: **30, 60, 90, 120, 145**.

---

Quando as imagens estiverem prontas, me diga a pasta. Eu importo os alongamentos e monto o vídeo do movimento.
