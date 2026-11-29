# IGNISPYRO FirePotential 3D � 0.5

Aplica��o aut�noma para **alinhamentos de vento, declive e exposi��o solar potencial**, com relevo 3D, pol�gonos numerados e liga��es geom�tricas. O simulador � um consumidor futuro separado. N�o calcula vegeta��o, humidade, ROS, per�metros futuros ou probabilidade de arder.

- Portal protegido: https://100.83.124.1:8181/firepotential/ (rede NAS/Tailscale, conta IGNISPYRO autorizada).
- Entrada pr�pria na Platform: https://100.83.124.1:8181/area/platform . Cart�o independente do simulador.
- Visualiza��o p�blica: https://dsantananet.github.io/ignispyro-firepotential-3d/ . O c�lculo WindNinja na cloud exige a entrada protegida do portal.
- Estudo e limites CPS: [docs/CPS-method.md](docs/CPS-method.md).
- Ensaios de execu��o/geometria: [docs/validation-2026-10-24.json](docs/validation-2026-10-24.json). N�o s�o valida��o operacional em inc�ndios observados.

## Utiliza��o

1. O mapa abre centrado em Portugal. A origem � um ponto (exemplo inicial Torre), coordenadas WGS84 ou um pol�gono/per�metro desenhado; o centro da vista n�o altera a origem.
2. Escolher a zona e data/hora UTC. Todas as posi��es solares s�o calculadas para a latitude/longitude reais; n�o h� regra fixa de vertente sul para todo o planeta.
3. No portal, selecionar WindNinja e1-6 horas e gerar os pol�gonos. Alterar par�metros n�o lan�a automaticamente outro c�lculo. Nunca incluir credenciais em URLs.
4. O sentido inicial segue as **setas do vento local de cada hora**. A posi��o do ponto n�o obriga o avan�o a ser radial. Um azimute fixo permite avaliar contra-vento; radial exterior � alternativa expl�cita. No modo a favor do vento, esse fator � favor�vel por constru��o quando o vento ultrapassa o limiar; n�o representa todas as frentes de um inc�ndio.
5. Abrir resultados guardados e escolher/reproduzir horas. Vento, incid�ncia, pol�gonos e liga��es mudam sem recalcular. As refer�ncias dos resultados antigos s�o preservadas.
6. Alternar CPS potencial, incid�ncia solar, orienta��o e declive; clicar nos pol�gonos e setas; exportar GeoJSON. A cor das setas representa intensidade e a ponta indica para onde sopra.

## Arquitetura e limites

O NAS serve a p�gina, aplica sess�o/CSRF e associa resultados � conta. O broker dedicado escuta no host apenas em 127.0.0.1:8190; n�o executa modelos de vento, relevo ou propaga��o. O workflow privado `web-firepotential.yml` executa WindNinja 4.0.0 oficial, com SHA-256 fixo, em GitHub Actions. Jobs de alinhamento n�o instalam o motor f�sico opcional do simulador.

O resultado compacto � emitido nos logs privados com compress�o, limites e SHA-256. O NAS verifica e persiste em PostGIS, esquema `firepotential`, tabelas jobs/polygons/links. A credencial GitHub existe s� no servidor. N�o h� tokens no navegador nem c�pia da credencial do computador. Esta entrega evita o limite de armazenamento de artefactos encontrado na conta GitHub.

Pol�gonos cont�guos s�o agregados por combina��o/regimes de vento, subida/descida e exposi��o. Pontua��o igual n�o basta se os fatores diferem. Ap�s agrega��o, a rede � reconstru�da das fronteiras comuns: sem liga��es internas antigas, duplicadas ou sem pol�gonos. Geometria anal�tica � separada da geometria arredondada (arcos partilhados Chaikin,2 itera��es, jun��es fixas). Chave persistente:(job,hora,ID); um n�mero n�o identifica a mesma regi�o entre horas.

Cobertura internacional depende do MDT e da previs�o. O motor escolhe UTM por zona/hemisf�rio ou proje��o polar, mantendo coordenadas de sa�da WGS84 e vetores este/norte verdadeiros. Limites atuais: 24 km por lado,1-6 horas, latitude entre -84.8� e 84.8�. Zonas que atravessem 180� devem ser divididas. Aus�ncia de dados bloqueia o c�lculo; n�o se inventa relevo ou vento.

WindNinja usa rugosidade fixa de terreno aberto, uma hip�tese aerodin�mica, n�o um mapa de vegeta��o. MDT Terrarium/Mapzen-AWS reprojetado a 100 m e buffer 25%; o produto cartogr�fico usa a resolu��o de an�lise declarada. Campos do buffer exterior n�o s�o entregues como se estivessem dentro da �rea escolhida. O vento a 10 m acima da cobertura n�o tem equival�ncia a 10 m AGL validada localmente. Os modelos t�rmico diurno e de estabilidade est�o desligados.

Exposi��o solar � **incid�ncia geom�trica potencial**, aproxima��o parcial ao pr�-aquecimento CPS. N�o h� temperatura de combust�vel medida, mem�ria t�rmica calibrada, sombra montanhosa ou nuvens assimiladas. Limiares 0.5 m/s, 60�, 5� e 0.35 s�o hip�teses do prot�tipo, n�o regras num�ricas universais de Campbell. CPS requer confronto com assinaturas observadas para uso operacional.

## Integra��o futura na Platform e no simulador

`integration/platform-entry.js` acrescenta uma entrada pr�pria na �rea Platform. Usar liga��o/p�gina pr�pria; n�o substituir o simulador nem abrir o broker diretamente. O portal preserva a identidade e o controlo de acesso existentes, sem heran�a autom�tica de administra��o.

API na mesma origem, com sess�o autorizada:
- `POST /api/firepotential/jobs`: `{bbox,origin,time,hours,vegetation:'grass',travel_mode:'wind'}`; origem GeoJSON Point/Polygon expl�cita. `X-CSRF-Token` do `/api/me` � necess�rio para escrita.
- `GET /api/firepotential/jobs`: resultados da pr�pria conta, com �rea/hora/resumo.
- `GET /api/firepotential/jobs/UUID`: estado.
- `GET /api/firepotential/jobs/UUID/result`: campos hor�rios u/v, pol�gonos anal�ticos/display, adjac�ncia e metadados. O motor consumidor deve usar os campos, n�o os tra�os das setas desenhadas.
- `/firepotential/?job=UUID`: abrir um resultado depois de entrar no portal.

No GeoJSON de exporta��o, `schema_version=firepotential/1.0`, `solver_ready=false`, `operational=false`. `potential_polygon` � anal�tico e `potential_polygon_display` � visual. Setas verdes s�o apenas refer�ncias, sem tempos de chegada. O consumidor f�sico ter� os seus pr�prios combust�veis, humidades e valida��o.

## Fontes e mapas

- ECMWF IFS 0.25 via Open-Meteo: https://open-meteo.com/en/docs . Consulta e validade identificadas; emiss�o/ciclo n�o fornecidos permanecem nulos. Inicializa��o regional n�o � assimila��o autom�tica de esta��es; respeitar termos do fornecedor.
- IPMA: https://api.ipma.pt/ . Esta��es/observa��es de Portugal, classes oficiais de rumo; dados ausentes e horas antigas mant�m-se expl�citos. Aldeia usa uma proje��o p�blica do arquivo IGNISPYRO, sem credenciais WU; altura observada n�o verificada.
- MTG FRP LSA SAF: https://lsa-saf.eumetsat.int/en/data/products/fire-products/mtfrp/ . Snapshot oficial datado sobre a Europa, CC BY 4.0, produto em demonstra��o; n�o � per�metro nem modifica o CPS. Cobertura/lat�ncia impedem chamar-lhe vigil�ncia global em tempo real.
- Relevo: Mapzen/AWS/Terrarium; atribui��es https://github.com/tilezen/joerd/blob/master/docs/attribution.md . Resolu��o/fonte original variam geograficamente.
- Sete fundos: OpenTopoMap, OpenStreetMap, h�brido/sat�lite/topogr�fico/cinza Esri e Carta Militar Itiner�ria CIGeoE 1:500 000 (Portugal continental). Carta25k/50k requer licenciamento; n�o inclu�do. https://www.igeoe.pt/index.php?id=237 . Mudar o mapa base n�o altera c�lculos; cr�ditos no mapa.
- Log�tipo oficial fornecido pelo utilizador; direitos da marca IGNISPYRO preservados.

## Desenvolvimento

Servir `dist/` com HTTP ou executar `node serve.cjs` para visualiza��o local. O fluxo cloud operacional usa o portal, sem motor local. `engine/gateway.cjs` � uma ponte local hist�rica, n�o requisito desta instala��o.

Verifica��es: `node test.cjs`, `node test-topology.cjs`, `node test-weather.cjs`, `node test-data.cjs`, `node test-ninja.cjs`, `node test-global.cjs`; `python -m unittest discover -s engine -p test_global_extent.py`. Pages verifica e publica `dist/`; atualiza observa��es/MTG em agenda sujeita ao fornecedor e ao GitHub. O navegador n�o envia outro trabalho cloud s� por alterar uma hora.

## Pontos de abertura entre pol�gonos (0.6.0)

O painel **Aberturas** cria v�rios pontos por liga��o entre pol�gonos adjacentes. Escolhe a liga��o no mapa, regista pontos candidatos, define o sentido da propaga��o (AB ou BA), move/inverte/remove pontos e exporta as anota��es no GeoJSON. As setas s�o desenhadas em coordenadas geogr�ficas com norte verdadeiro; n�o s�o vetores de vento nem uma previs�o de avan�o.

As altera��es ficam guardadas no armazenamento local do navegador por resultado e hora. **N�o sincronizam com o servidor/QNAP** nesta vers�o. O produto continua experimental, com operational=false e solver_ready=false. A bateria automatizada cobre geometrias e sentidos sint�ticos; falta valida��o visual sobre um inc�ndio observado e n�o se declara valida��o operacional.

