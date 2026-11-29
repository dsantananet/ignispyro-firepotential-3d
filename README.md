# IGNISPYRO FirePotential 3D · 0.8.0

Aplicação autónoma para **alinhamentos de vento, declive e exposição solar potencial**, com relevo 3D, índice ponderado, camadas de declive/vertente/exposição e ligações cartográficas filtradas. O simulador é um consumidor futuro separado. Não calcula vegetação, humidade, ROS, perímetros futuros ou probabilidade de arder.

- Portal protegido: https://100.83.124.1:8181/firepotential/ (rede NAS/Tailscale, conta IGNISPYRO autorizada).
- Entrada própria na Platform: https://100.83.124.1:8181/area/platform . Cartão independente do simulador.
- Visualização pública: https://dsantananet.github.io/ignispyro-firepotential-3d/ . O cálculo WindNinja na cloud exige a entrada protegida do portal.
- Estudo e limites CPS: [docs/CPS-method.md](docs/CPS-method.md).
- Ensaios de execução/geometria: [docs/validation-2026-10-24.json](docs/validation-2026-10-24.json). Não são validação operacional em incêndios observados.

## Utilização

1. O mapa abre centrado em Portugal. A origem é um ponto (exemplo inicial Torre), coordenadas WGS84 ou um polígono/perímetro desenhado; o centro da vista não altera a origem.
2. Escolher a zona e data/hora UTC. Todas as posições solares são calculadas para a latitude/longitude reais; não há regra fixa de vertente sul para todo o planeta.
3. No portal, selecionar WindNinja e1–6 horas e gerar os polígonos. Alterar parâmetros não lança automaticamente outro cálculo. Nunca incluir credenciais em URLs.
4. O sentido inicial segue as **setas do vento local de cada hora**. A posição do ponto não obriga o avanço a ser radial. Um azimute fixo permite avaliar contra-vento; radial exterior é alternativa explícita. No modo a favor do vento, esse fator é favorável por construção quando o vento ultrapassa o limiar; não representa todas as frentes de um incêndio.
5. Abrir resultados guardados e escolher/reproduzir horas. Vento, incidência, polígonos e ligações mudam sem recalcular. As referências dos resultados antigos são preservadas.
6. Alternar CPS potencial, incidência solar, orientação e declive; clicar nos polígonos e setas; exportar GeoJSON. A cor das setas representa intensidade e a ponta indica para onde sopra.

## Arquitetura e limites

O NAS serve a página, aplica sessão/CSRF e associa resultados à conta. O broker dedicado escuta no host apenas em 127.0.0.1:8190; não executa modelos de vento, relevo ou propagação. O workflow privado `web-firepotential.yml` executa WindNinja 4.0.0 oficial, com SHA-256 fixo, em GitHub Actions. Jobs de alinhamento não instalam o motor físico opcional do simulador.

O resultado compacto é emitido nos logs privados com compressão, limites e SHA-256. O NAS verifica e persiste em PostGIS, esquema `firepotential`, tabelas jobs/polygons/links. A credencial GitHub existe só no servidor. Não há tokens no navegador nem cópia da credencial do computador. Esta entrega evita o limite de armazenamento de artefactos encontrado na conta GitHub.

Polígonos contíguos são agregados por combinação/regimes de vento, subida/descida e exposição. Pontuação igual não basta se os fatores diferem. Após agregação, a rede é reconstruída das fronteiras comuns: sem ligações internas antigas, duplicadas ou sem polígonos. Geometria analítica é separada da geometria arredondada (arcos partilhados Chaikin,2 iterações, junções fixas). Chave persistente:(job,hora,ID); um número não identifica a mesma região entre horas.

Cobertura internacional depende do MDT e da previsão. O motor escolhe UTM por zona/hemisfério ou projeção polar, mantendo coordenadas de saída WGS84 e vetores este/norte verdadeiros. Limites atuais: 24 km por lado,1–6 horas, latitude entre -84.8° e 84.8°. Zonas que atravessem 180° devem ser divididas. Ausência de dados bloqueia o cálculo; não se inventa relevo ou vento.

WindNinja usa rugosidade fixa de terreno aberto, uma hipótese aerodinâmica, não um mapa de vegetação. MDT Terrarium/Mapzen-AWS reprojetado a 100 m e buffer 25%; o produto cartográfico usa a resolução de análise declarada. Campos do buffer exterior não são entregues como se estivessem dentro da área escolhida. O vento a 10 m acima da cobertura não tem equivalência a 10 m AGL validada localmente. Os modelos térmico diurno e de estabilidade estão desligados.

Exposição solar é **incidência geométrica potencial**, aproximação parcial ao pré-aquecimento CPS. Não há temperatura de combustível medida, memória térmica calibrada, sombra montanhosa ou nuvens assimiladas. Limiares 0.05 m/s (vetor binário), 0.5 m/s (suporte ponderado), 60°, 5° e 0.35 são hipóteses do protótipo, não regras numéricas universais de Campbell. CPS requer confronto com assinaturas observadas para uso operacional.

## Integração futura na Platform e no simulador

`integration/platform-entry.js` acrescenta uma entrada própria na área Platform. Usar ligação/página própria; não substituir o simulador nem abrir o broker diretamente. O portal preserva a identidade e o controlo de acesso existentes, sem herança automática de administração.

API na mesma origem, com sessão autorizada:
- `POST /api/firepotential/jobs`: `{bbox,origin,time,hours,vegetation:'grass',travel_mode:'wind'}`; origem GeoJSON Point/Polygon explícita. `X-CSRF-Token` do `/api/me` é necessário para escrita.
- `GET /api/firepotential/jobs`: resultados da própria conta, com área/hora/resumo.
- `GET /api/firepotential/jobs/UUID`: estado.
- `GET /api/firepotential/jobs/UUID/result`: campos horários u/v, polígonos analíticos/display, adjacência e metadados. O motor consumidor deve usar os campos, não os traços das setas desenhadas.
- `/firepotential/?job=UUID`: abrir um resultado depois de entrar no portal.

No GeoJSON de exportação, `schema_version=firepotential/1.0`, `solver_ready=false`, `operational=false`. `potential_polygon` é analítico e `potential_polygon_display` é visual. Setas verdes são apenas referências, sem tempos de chegada. O consumidor físico terá os seus próprios combustíveis, humidades e validação.

## Fontes e mapas

- ECMWF IFS 0.25 via Open-Meteo: https://open-meteo.com/en/docs . Consulta e validade identificadas; emissão/ciclo não fornecidos permanecem nulos. Inicialização regional não é assimilação automática de estações; respeitar termos do fornecedor.
- IPMA: https://api.ipma.pt/ . Estações/observações de Portugal, classes oficiais de rumo; dados ausentes e horas antigas mantêm-se explícitos. Aldeia usa uma projeção pública do arquivo IGNISPYRO, sem credenciais WU; altura observada não verificada.
- MTG FRP LSA SAF: https://lsa-saf.eumetsat.int/en/data/products/fire-products/mtfrp/ . Snapshot oficial datado sobre a Europa, CC BY 4.0, produto em demonstração; não é perímetro nem modifica o CPS. Cobertura/latência impedem chamar-lhe vigilância global em tempo real.
- Relevo: Mapzen/AWS/Terrarium; atribuições https://github.com/tilezen/joerd/blob/master/docs/attribution.md . Resolução/fonte original variam geograficamente.
- Sete fundos: OpenTopoMap, OpenStreetMap, híbrido/satélite/topográfico/cinza Esri e Carta Militar Itinerária CIGeoE 1:500 000 (Portugal continental). Carta25k/50k requer licenciamento; não incluído. https://www.igeoe.pt/index.php?id=237 . Mudar o mapa base não altera cálculos; créditos no mapa.
- Logótipo oficial fornecido pelo utilizador; direitos da marca IGNISPYRO preservados.

## Desenvolvimento

Servir `dist/` com HTTP ou executar `node serve.cjs` para visualização local. O fluxo cloud operacional usa o portal, sem motor local. `engine/gateway.cjs` é uma ponte local histórica, não requisito desta instalação.

Verificações: `node test.cjs`, `node test-topology.cjs`, `node test-weather.cjs`, `node test-data.cjs`, `node test-ninja.cjs`, `node test-global.cjs`; `python -m unittest discover -s engine -p test_global_extent.py`. Pages verifica e publica `dist/`; atualiza observações/MTG em agenda sujeita ao fornecedor e ao GitHub. O navegador não envia outro trabalho cloud só por alterar uma hora.


## Corredor preferencial — revisão de 24/11/2026

O controlo **Corredor preferencial** seleciona os polígonos completos que intersectam uma faixa curva. Quando o resultado inclui uma rede física de caminhos principais, segue o ramo principal que alcança o maior tempo de chegada. Na ausência dessa rede, segue o campo de vento local, sem calcular propagação. A referência radial mantém o domínio completo; o azimute fixo usa a direção escolhida pelo analista.

A faixa tem meia largura inicial igual a uma célula e cresce 12% da distância percorrida. A retaguarda usa o vento local em sentido inverso, limitada a 15% da diagonal do domínio. Estes valores são opções cartográficas experimentais, sem calibração em incêndios reais. Não descrevem um intervalo probabilístico. O cálculo para com vento inferior a 0,5 m/s, fora da cobertura ou no limite espacial.

A seleção reduz números e ligações sobrepostos. Desmarcar o controlo restaura todos os polígonos. O GeoJSON descarrega a mesma seleção e os contactos cujos dois extremos estão presentes, com a origem, o contorno do corredor e metadados da seleção. Os polígonos são completos, não recortados; os valores CPS permanecem intactos. O contorno seleciona uma área de análise, sem transformar vento em perímetro previsto.

Verificação: `node test-corridor.cjs`, restante suite e ensaio no navegador com terreno real e vento manual hipotético: 120→31 polígonos, 247→60 contactos. Estes números descrevem apenas esse ensaio.


## Pontos de abertura entre polígonos (0.6.1)

O painel **Aberturas** cria vários pontos por ligação entre polígonos adjacentes. Escolhe a ligação no mapa, regista pontos candidatos, define o sentido da propagação (A→B ou B→A), move/inverte/remove pontos e exporta as anotações no GeoJSON. Os Y hidrográficos são símbolos vermelhos rodados pelo rumo do vento local mais próximo. As setas das aberturas editadas seguem o rumo geográfico do polígono de origem; quando esse rumo segue o vento, a seta acompanha o vento. Não são uma previsão de avanço.

As alterações ficam guardadas no armazenamento local do navegador por resultado e hora. **Não sincronizam com o servidor/QNAP** nesta versão. O produto continua experimental, com `operational=false` e `solver_ready=false`. A bateria automatizada cobre geometrias e sentidos sintéticos; falta validação visual sobre um incêndio observado e não se declara validação operacional.


## Fontes de vento: requisitos por modo

- **WindNinja automático** só executa no portal IGNISPYRO autenticado; o visualizador público encaminha o utilizador para o motor web.
- **Previsão horária ECMWF IFS** requer ligação à Internet e hora dentro do horizonte disponibilizado pelo Open-Meteo.
- **Observações IPMA/Aldeia** requerem uma estação e observação válida na hora escolhida; são aplicadas uniformemente, sem correção pelo relevo.
- **Cenário uniforme manual** usa direção e velocidade indicadas pelo utilizador.
- **Campo local WindNinja** requer importar GeoJSON de vetores que cubra a zona, com vetores até 1 km.
- **Vento do simulador** só está disponível quando lançado a partir de um cenário e para a hora desse cenário.

Fontes que exigem entrada ou dados explícitos pedem agora confirmação pelo botão **Gerar polígonos**; falhas de disponibilidade não são substituídas por dados inventados.


## 0.7.0 — aberturas hidrográficas e resolução de vertentes

A grelha local passa a 100 m (limite de 18 000 células); os grupos contíguos são separados pelo alinhamento CPS e por classes cartográficas mais legíveis: vertente em setores de 90°, declive em bandas de 10°, incidência solar em bandas de 0,3, vento em setores de 90° e índice ponderado em bandas de 20 pontos. A generalização de pequenas manchas só agrega células com as mesmas classes de terreno. O raster de relevo mantém a sua resolução própria e o resultado continua exploratório.

A edição de aberturas usa junções em Y da rede OpenStreetMap consultada através do Overpass. Um ponto tem de coincidir com uma junção Y real a até 60 m da fronteira partilhada; sem rede consultável ou candidato, a edição fica indisponível e nenhum ponto sintético é criado. As setas seguem o rumo de avanço de referência do polígono de origem, em azimute geográfico. Os pontos rosa/vermelhos são deteções MTG FRP, não perímetros de incêndio, e têm legenda. As junções hidrográficas e os pontos de abertura são marcados com um Y vermelho; o controlo **Mostrar/ocultar linhas de água, junções Y e aberturas** alterna a sua visibilidade no mapa.

Persistência: armazenamento local do navegador e exportação GeoJSON; ainda sem gravação/sincronização PostGIS/QNAP. A versão continua experimental (`operational=false`, `solver_ready=false`).


## 0.8.0 — índice ponderado de terreno

A camada inicial passa a mostrar um índice relativo contínuo de 0 a 100, mantendo a classificação CPS 0–3 disponível em separado. Pesos exploratórios explícitos: vento 35%, declive/alinhamento com a subida 35%, exposição solar direta 30% (a incidência usa a orientação da vertente e a posição solar). O suporte do vento depende da velocidade (0,5–8 m/s) e da direção; o suporte do declive varia entre 5° e 30° e cai com o desalinhamento; a incidência solar é normalizada a 0,7. Os valores são indicadores exploratórios, não probabilidades, ROS, intensidade ou previsão de propagação.\n

Código-fonte ZIP da aplicação: https://github.com/dsantananet/ignispyro-firepotential-3d/archive/refs/heads/main.zip . É o código da aplicação web, não um instalador offline.


## 0.8.3 — vento fraco e diagnóstico de zonas

O vento conta como fator binário quando existe vetor utilizável (>=0,05 m/s) alinhado até 60°. O índice ponderado mantém o suporte de intensidade a partir de 0,5 m/s; assim, vento fraco pode contar como direção no CPS sem receber suporte ponderado significativo. Vetor nulo não tem direção válida. As zonas agregadas preservam velocidade média e intervalos angulares, e o popup explica ambos os limiares. São limiares exploratórios, não uma especificação universal do CPS.

## 0.8.2 — classificação CPS cloud usada na agregação

Corrigida a sequência cloud: a amostragem DEM/vento recalcula agora os fatores CPS na geometria analítica, que é a entrada da agregação de zonas. Os valores recalculados são copiados para a geometria de visualização antes de agregar. Isto evita que a vista mostre propriedades antigas do resultado remoto (por exemplo 1/3) quando a reclassificação local indica dois fatores (2/3). Foi acrescentado um teste de regressão para esta passagem. Continua por confirmar com o polígono real do utilizador no mapa.

## 0.8.1 — referência de avanço e leitura CPS

A classificação cloud agora usa a direção pedida no cenário para calcular os três fatores e para a apresentar. Metadados divergentes ficam registados; quando faltam, o modo inicial da interface (vento local) é usado em vez da referência radial implícita. O detalhe do polígono expõe rumo testado, desvio ao vento e desvio à linha de maior declive. Assim, um CPS 2/3 pode ser auditado pelos três indicadores individuais: vento, subida e incidência solar favorável.

A exposição solar é horária e depende da posição solar e do aspeto/declive da vertente. É um indicador instantâneo, não mede diretamente temperatura ou humidade do combustível, sombra topográfica nem pré-aquecimento acumulado. A figura da evolução diária de inflamabilidade é uma hipótese conceptual útil para orientar a evolução do modelo, mas não deve ser convertida numa regra quantitativa sem dados locais de combustível e validação.

### Evolução para modelo híbrido e aprendizagem automática

Manter separados: (1) alinhamento CPS interpretável; (2) perigo/condição do combustível; (3) probabilidade de passagem nas ligações; e (4) comportamento/propagação física. Primeiro, avaliar um modelo tabular simples com observações reais e covariáveis de terreno, combustível e meteorologia. Séries recorrentes ou CNN/U-Net só se justificam quando existir volume e resolução espacial/temporal suficientes de perímetros observados.

Dados sintéticos podem servir para testes de sensibilidade ou pré-treino, mas não validam desempenho. Não treinar e avaliar uma RNA contra rótulos CPS produzidos pelas mesmas regras: isso apenas reproduziria a regra. A avaliação deve separar incêndios e períodos entre treino e teste, usar perímetros observados e reportar erro espacial, avanço/área e incerteza. Comprimento de chama e sugestão de táticas exigem variáveis e validação próprias; não decorrem apenas de vento, declive e exposição.

Referências para enquadramento: [Guia de metodologia de polígonos de potencial de fogo dos Bombers](https://interior.gencat.cat/web/.content/home/030_arees_dactuacio/bombers/foc_forestal/publicacions_tecniques_i_normativa/guies_tecniques/operacions_i_maniobres/Guia_metodologia_poligonos_de_potencial_de_fuego_Bombers_CAST.pdf), [FIREfficient Wildfire Analyst](https://firefficient.ctfc.cat/wp-content/uploads/2014/02/WILDFIRE-analyst-course_v2.pdf), [WorldWindEarth WMT](https://github.com/WorldWindEarth/wildfire), [Emxsys Wildfire Management Tool](https://github.com/emxsys/wildfire-management-tool), [Mesogeos](https://github.com/Orion-AI-Lab/mesogeos). Estes são referências de método/ferramenta/dados, não evidência de validação operacional do FirePotential.
