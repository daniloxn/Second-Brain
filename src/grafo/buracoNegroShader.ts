// Shaders GLSL do buraco negro relativístico com lente gravitacional, anel de fótons e disco de acreção.
// Não gerencia cena nem controles; apenas fornece o código de vértice e fragmento.

export const SHADER_VERTICE_BURACO_NEGRO = /* glsl */ `
  varying vec3 vPosicaoMundo;

  void main() {
    vec4 mundo = modelMatrix * vec4(position, 1.0);
    vPosicaoMundo = mundo.xyz;
    gl_Position = projectionMatrix * viewMatrix * mundo;
  }
`;

export const SHADER_FRAGMENTO_BURACO_NEGRO = /* glsl */ `
  uniform float tempo;
  uniform float destaque;
  uniform float raioCampo;
  uniform float raioSombra;
  uniform float raioSchwarzschild;
  uniform float raioInternoDisco;
  uniform float raioExternoDisco;

  varying vec3 vPosicaoMundo;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float ruido3D(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);

    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);
    return mix(nxy0, nxy1, f.z);
  }

  // Três oitavas: a quarta somava só 1/16 da amplitude e custava um quarto do ruído por passo da marcha.
  float fbm3D(vec3 p) {
    float soma = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 3; i++) {
      soma += amp * ruido3D(p);
      p = p * 2.09 + vec3(13.1, 7.7, 5.3);
      amp *= 0.5;
    }
    return soma;
  }

  // Campo estelar procedural para mostrar arcos de Einstein ao redor do horizonte.
  vec3 estrelasLenteadas(vec3 dir, float forcaLente) {
    vec3 grade = dir * 78.0;
    vec3 celula = floor(grade);
    vec3 fr = fract(grade) - 0.5;
    float semente = hash31(celula);
    if (semente < 0.942) return vec3(0.0);
    vec3 desloc = (vec3(hash31(celula + 1.1), hash31(celula + 2.3), hash31(celula + 3.7)) - 0.5) * 0.55;
    float d = length(fr - desloc);
    float ponto = exp(-d * d * 46.0) * smoothstep(0.942, 0.998, semente);
    vec3 cor = mix(vec3(0.68, 0.82, 0.98), vec3(1.0, 0.92, 0.80), fract(semente * 31.7));
    return cor * ponto * forcaLente * 1.65;
  }

  void main() {
    vec3 ro = cameraPosition;
    vec3 rd = normalize(vPosicaoMundo - cameraPosition);

    float b = dot(ro, rd);
    float c = dot(ro, ro) - raioCampo * raioCampo;
    float disc = b * b - c;
    if (disc <= 0.0) discard;

    float raizDisc = sqrt(disc);
    float tEntrada = max(-b - raizDisc, 0.0);
    float tSaida = -b + raizDisc;
    if (tSaida <= tEntrada) discard;

    vec3 p = ro + rd * tEntrada;
    vec3 v = rd;
    // Alinha o disco de acreção ao mesmo plano equatorial das estrelas.
    vec3 normalDisco = normalize(vec3(0.0, 1.0, 0.0));
    vec3 eixoU = normalize(cross(normalDisco, vec3(0.0, 0.0, 1.0)));
    vec3 eixoW = normalize(cross(normalDisco, eixoU));

    vec3 luzAcumulada = vec3(0.0);
    float transmitancia = 1.0;
    float menorRaio = raioCampo;
    bool capturado = false;
    float tPercorrido = tEntrada;

    for (int passo = 0; passo < 96; passo++) {
      float r = length(p);
      menorRaio = min(menorRaio, r);

      if (r <= raioSchwarzschild * 1.05) {
        capturado = true;
        break;
      }
      if (tPercorrido > tSaida + 14.0 || r > raioCampo * 1.06) {
        break;
      }

      // Deflexão geodésica relativística em métrica de Schwarzschild.
      vec3 momento = cross(p, v);
      float h2 = dot(momento, momento);
      float r5 = pow(max(r, 0.5), 5.0);
      vec3 aceleracao = -1.5 * raioSchwarzschild * h2 * p / r5;

      float dt = clamp(r * 0.072, 0.12, 0.48);
      v = normalize(v + aceleracao * dt);
      p += v * dt;
      tPercorrido += dt;

      // Plano equatorial do disco de acreção com faixas turbulentas e faixas escuras de poeira.
      float dPlano = dot(p, normalDisco);
      vec3 pPlano = p - normalDisco * dPlano;
      float rDisco = length(pPlano);

      if (rDisco > raioInternoDisco * 0.85 && rDisco < raioExternoDisco) {
        float espessura = 0.095 + 0.014 * rDisco;
        if (abs(dPlano) < espessura * 2.5) {
          float perfilVertical = exp(-(dPlano * dPlano) / (espessura * espessura));
          float u = dot(pPlano, eixoU);
          float w = dot(pPlano, eixoW);
          float angulo = atan(w, u);
          float rotacaoKepler = tempo * (0.92 / pow(max(rDisco * 0.16, 0.35), 1.15));
          float fase = angulo + rotacaoKepler;

          float faixaRadial = smoothstep(raioInternoDisco * 0.86, raioInternoDisco * 1.14, rDisco)
                            * (1.0 - smoothstep(raioExternoDisco * 0.52, raioExternoDisco, rDisco));

          float ondulacao = ruido3D(vec3(cos(fase * 2.0), sin(fase * 2.0), rDisco * 0.35));
          float aneisFinos = pow(0.5 + 0.5 * sin(rDisco * 8.5 + ondulacao * 5.0), 2.1);
          vec3 coordRuido = vec3(cos(fase) * rDisco * 0.28, dPlano * 1.5, sin(fase) * rDisco * 0.28);
          float turbulencia = fbm3D(coordRuido + vec3(rDisco * 0.22, 0.0, -tempo * 0.06));
          float graos = pow(ruido3D(vec3(cos(fase) * rDisco * 20.0, rDisco * 9.0, sin(fase) * rDisco * 20.0)), 5.0);
          float densidade = perfilVertical * faixaRadial * (0.18 + turbulencia * 0.8)
                          * (0.30 + aneisFinos * 0.70 + graos * 1.15);

          if (densidade > 0.004) {
            float fracaoRaio = clamp((rDisco - raioInternoDisco) / (raioExternoDisco - raioInternoDisco), 0.0, 1.0);
            vec3 dirVelocidade = normalize(cross(normalDisco, pPlano));
            float doppler = dot(dirVelocidade, -rd);

            // Gradiente térmico realista: borda interna incandescente, corpo dourado-âmbar, borda externa cobre.
            vec3 corQuente = vec3(1.0, 0.94, 0.82);
            vec3 corMedia = vec3(0.90, 0.64, 0.34);
            vec3 corFria = vec3(0.46, 0.22, 0.10);
            vec3 corDisco = mix(corQuente, corMedia, smoothstep(0.0, 0.42, fracaoRaio));
            corDisco = mix(corDisco, corFria, smoothstep(0.40, 1.0, fracaoRaio));
            corDisco = mix(corDisco, vec3(0.86, 0.93, 1.0), clamp(doppler * 0.28, 0.0, 0.28));

            float ganhoDoppler = pow(clamp(1.0 + doppler * 0.58, 0.35, 1.60), 1.7);
            float brilhoInterno = mix(3.35, 0.55, pow(fracaoRaio, 0.58));
            vec3 emissao = corDisco * densidade * ganhoDoppler * brilhoInterno * dt;

            luzAcumulada += transmitancia * emissao;
            transmitancia *= exp(-densidade * dt * 1.05);
            if (transmitancia < 0.02) break;
          }
        }
      }
    }

    // O raio de impacto mantém um contorno estreito mesmo quando a marcha termina perto da órbita crítica.
    vec3 impacto = cross(rd, cross(ro, rd));
    float raioAparente = length(impacto);
    float bordaSombra = raioAparente - raioSombra;
    float larguraPixel = max(fwidth(raioAparente), 0.01);
    float distanciaAnel = (bordaSombra - 0.38) / (0.18 + larguraPixel * 0.4);
    float distanciaHalo = (bordaSombra - 0.46) * 1.15;
    float anelAparente = exp(-distanciaAnel * distanciaAnel);
    float haloAparente = exp(-distanciaHalo * distanciaHalo);
    vec3 direcaoImpacto = impacto / max(raioAparente, 0.001);
    float texturaAnel = ruido3D(direcaoImpacto * 53.0 + vec3(0.0, tempo * 0.17, 0.0));
    vec3 luzAnelAparente = vec3(1.0, 0.79, 0.54)
      * (anelAparente * (0.7 + texturaAnel * 1.35) + haloAparente * 0.21);

    float raioFotons = raioSchwarzschild * 1.54;
    float distFoton = abs(menorRaio - raioFotons);
    float anelFotons = exp(-distFoton * distFoton * 16.0);
    float haloProximo = exp(-max(menorRaio - raioFotons, 0.0) * 1.35) * 0.14;
    vec3 luzHorizonte = vec3(1.0, 0.91, 0.74) * (anelFotons * 0.63 + haloProximo);

    float deflexao = length(v - rd);
    float bordaSuave = 1.0 - smoothstep(raioCampo * 0.46, raioCampo * 0.86, menorRaio);
    float pesoLente = smoothstep(0.06, 0.56, deflexao) * bordaSuave;

    // Distorção sutil do espaço-tempo e arcos estelares ao redor da sombra sem borda visível.
    vec3 brilhoLente = mix(vec3(0.22, 0.32, 0.52), vec3(0.88, 0.72, 0.50), anelFotons) * pesoLente * 0.11;
    vec3 estrelasCurvadas = estrelasLenteadas(v, pesoLente);

    vec3 corSaida = luzAcumulada + luzAnelAparente * transmitancia;
    if (!capturado) corSaida += (luzHorizonte * bordaSuave + brilhoLente + estrelasCurvadas) * transmitancia;
    corSaida *= 1.0 + destaque * 0.16;
    float opacidade = capturado ? 1.0 : clamp(1.0 - transmitancia + anelFotons * 0.50 * bordaSuave + pesoLente * 0.22, 0.0, 1.0);
    if (opacidade < 0.003 && max(corSaida.r, max(corSaida.g, corSaida.b)) < 0.003) discard;

    gl_FragColor = vec4(corSaida, opacidade);
  }
`;
