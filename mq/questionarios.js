// ════════════════════════════════════════════════════════════════════════
//  Fisio+ — MQ (Questionários Funcionais): DADOS e CÁLCULOS
//
//  Perguntas, opções, pontos e fórmulas copiados SEM MUDANÇA do MQ antigo
//  (bundle de 2026), para que os escores continuem idênticos aos já salvos.
//  Cada resposta guarda o número de pontos da opção (scores[i]).
//  Usado pelo profissional (mq/app.html) e pelo paciente (link ?q=…).
// ════════════════════════════════════════════════════════════════════════
(function () {
// Escala numérica 0–10 (botões 0…10). "inverter": o 0 vale 10 pontos.
function escala(min, max, inverter) {
  const options = Array.from({ length: 11 }, (_, i) => String(i));
  return { options, scores: options.map((_, i) => inverter ? 10 - i : i), escala: { min, max } };
}
// Níveis de atividade do IKDC (itens 1, 5, 7 e 8).
const NIVEL = [`Atividades muito extenuantes, como saltar ou girar (basquete, futebol)`, `Atividades extenuantes, como trabalho físico pesado, esqui ou tênis`,
  `Atividades moderadas, como trabalho físico moderado, corrida ou trote`, `Atividades leves, como caminhar, trabalho doméstico ou jardinagem`,
  `Incapaz de realizar qualquer uma das atividades acima por causa do joelho`];

const QUESTIONARIOS = {
    ikdc: {
        id: `ikdc`,
        versao: 2,
        name: `IKDC Subjetivo`,
        region: `Joelho`,
        color: `#3B82F6`,
        icon: `🦵`,
        description: `International Knee Documentation Committee — formulário subjetivo do joelho (18 itens): sintomas, atividade esportiva e função.`,
        score_info: `0–100 pts. Quanto maior, melhor a função. Fórmula oficial: soma dos 18 itens ÷ 87 × 100 (a função antes da lesão não entra no escore).`,
        sections: [{
            title: `Sintomas`,
            questions: [
                { id: `q1`, text: `Qual o nível de atividade mais alto que você consegue realizar sem dor significativa no joelho?`, options: NIVEL, scores: [4, 3, 2, 1, 0] },
                { id: `q2`, text: `Nas últimas 4 semanas, ou desde a lesão, com que frequência você sentiu dor?`, ...escala(`Nunca`, `Constantemente`, true) },
                { id: `q3`, text: `Se você sente dor, qual a intensidade?`, ...escala(`Sem dor`, `Pior dor imaginável`, true) },
                { id: `q4`, text: `Nas últimas 4 semanas, ou desde a lesão, quanto o seu joelho ficou rígido ou inchado?`, options: [`Nada`, `Pouco`, `Moderadamente`, `Muito`, `Extremamente`], scores: [4, 3, 2, 1, 0] },
                { id: `q5`, text: `Qual o nível de atividade mais alto que você consegue realizar sem inchaço significativo no joelho?`, options: NIVEL, scores: [4, 3, 2, 1, 0] },
                { id: `q6`, text: `Nas últimas 4 semanas, ou desde a lesão, o seu joelho travou ou ficou preso?`, options: [`Não`, `Sim`], scores: [1, 0] },
                { id: `q7`, text: `Qual o nível de atividade mais alto que você consegue realizar sem que o joelho falseie (ceda)?`, options: NIVEL, scores: [4, 3, 2, 1, 0] }
            ]
        }, {
            title: `Atividades esportivas`,
            questions: [
                { id: `q8`, text: `Qual o nível de atividade mais alto que você consegue realizar regularmente?`, options: NIVEL, scores: [4, 3, 2, 1, 0] },
                ...[[`q9a`, `Subir escadas`], [`q9b`, `Descer escadas`], [`q9c`, `Ajoelhar-se (apoiar na frente do joelho)`], [`q9d`, `Agachar`],
                    [`q9e`, `Sentar com o joelho dobrado`], [`q9f`, `Levantar de uma cadeira`], [`q9g`, `Correr em linha reta`],
                    [`q9h`, `Saltar e aterrissar sobre a perna afetada`], [`q9i`, `Parar e começar a andar/correr rapidamente`]]
                    .map(([id, t]) => ({ id, text: `Quanto o seu joelho afeta a sua capacidade de: ${t}?`, options: [`Nenhuma dificuldade`, `Dificuldade mínima`, `Dificuldade moderada`, `Extremamente difícil`, `Incapaz de fazer`], scores: [4, 3, 2, 1, 0] }))
            ]
        }, {
            title: `Função`,
            questions: [
                { id: `q10`, text: `Como você classificaria a função ATUAL do seu joelho? (0 = não consegue realizar nenhuma atividade diária habitual; 10 = função normal, excelente)`, ...escala(`Não consegue realizar atividades diárias`, `Função normal, excelente`, false) }
            ]
        }],
        calculate: e => Math.round([`q1`, `q2`, `q3`, `q4`, `q5`, `q6`, `q7`, `q8`, `q9a`, `q9b`, `q9c`, `q9d`, `q9e`, `q9f`, `q9g`, `q9h`, `q9i`, `q10`].reduce((t, n) => t + (e[n] ?? 0), 0) / 87 * 100 * 10) / 10
    },
    lysholm: {
        id: `lysholm`,
        name: `Lysholm`,
        region: `Joelho`,
        color: `#60A5FA`,
        icon: `🦵`,
        description: `Escala de Lysholm — avalia sintomas e função em lesões ligamentares e meniscais do joelho.`,
        score_info: `0–100 pts. ≥95 excelente, 84–94 bom, 65–83 regular, <65 ruim.`,
        sections: [{
            title: `Questões`,
            questions: [{
                id: `l1`,
                text: `Claudicação (mancar ao andar)`,
                options: [`Nenhuma`, `Leve ou periódica`, `Intensa e constante`],
                scores: [5, 3, 0]
            }, {
                id: `l2`,
                text: `Apoio (necessidade de suporte)`,
                options: [`Nenhum suporte`, `Bengala ou muleta`, `Impossível apoiar`],
                scores: [5, 2, 0]
            }, {
                id: `l3`,
                text: `Bloqueio do joelho`,
                options: [`Sem bloqueio`, `Sensação de bloqueio sem bloqueio real`, `Bloqueio ocasional`, `Bloqueio frequente`, `Bloqueio ao exame`],
                scores: [15, 10, 6, 2, 0]
            }, {
                id: `l4`,
                text: `Instabilidade (falseio)`,
                options: [`Nunca`, `Raramente em atividade intensa`, `Frequentemente em atividade intensa`, `Ocasionalmente em atividade diária`, `Frequentemente em atividade diária`, `A cada passo`],
                scores: [25, 20, 15, 10, 5, 0]
            }, {
                id: `l5`,
                text: `Dor`,
                options: [`Nenhuma`, `Inconstante/leve em atividade intensa`, `Significativa em atividade intensa`, `Significativa após caminhada >2km`, `Significativa após caminhada <2km`, `Constante`],
                scores: [25, 20, 15, 10, 5, 0]
            }, {
                id: `l6`,
                text: `Inchaço`,
                options: [`Nenhum`, `Com atividade intensa`, `Com atividade comum`, `Constante`],
                scores: [10, 6, 2, 0]
            }, {
                id: `l7`,
                text: `Subir escadas`,
                options: [`Sem problemas`, `Levemente comprometido`, `Um degrau por vez`, `Impossível`],
                scores: [10, 6, 2, 0]
            }, {
                id: `l8`,
                text: `Agachar`,
                options: [`Sem problemas`, `Levemente comprometido`, `Não além de 90°`, `Impossível`],
                scores: [5, 4, 2, 0]
            }]
        }],
        calculate: e => Object.values(e).reduce((e, t) => e + t, 0)
    },
    womac: {
        id: `womac`,
        name: `WOMAC`,
        region: `Quadril`,
        color: `#8B5CF6`,
        icon: `🦴`,
        description: `Western Ontario and McMaster — dor, rigidez e função física em osteoartrite.`,
        score_info: `0–96 pts. Quanto menor, melhor a função.`,
        sections: [{
            title: `Dor (últimas 48h)`,
            questions: [{
                id: `d1`,
                text: `Ao caminhar em superfície plana`,
                options: [`Nenhuma`, `Pouca`, `Moderada`, `Intensa`, `Muito intensa`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `d2`,
                text: `Ao subir ou descer escadas`,
                options: [`Nenhuma`, `Pouca`, `Moderada`, `Intensa`, `Muito intensa`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `d3`,
                text: `À noite na cama`,
                options: [`Nenhuma`, `Pouca`, `Moderada`, `Intensa`, `Muito intensa`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `d4`,
                text: `Ao sentar ou deitar`,
                options: [`Nenhuma`, `Pouca`, `Moderada`, `Intensa`, `Muito intensa`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `d5`,
                text: `Ao ficar em pé`,
                options: [`Nenhuma`, `Pouca`, `Moderada`, `Intensa`, `Muito intensa`],
                scores: [0, 1, 2, 3, 4]
            }]
        }, {
            title: `Rigidez`,
            questions: [{
                id: `r1`,
                text: `Rigidez matinal ao acordar`,
                options: [`Nenhuma`, `Pouca`, `Moderada`, `Intensa`, `Muito intensa`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `r2`,
                text: `Rigidez após descanso durante o dia`,
                options: [`Nenhuma`, `Pouca`, `Moderada`, `Intensa`, `Muito intensa`],
                scores: [0, 1, 2, 3, 4]
            }]
        }, {
            title: `Função Física`,
            questions: [{
                id: `f1`,
                text: `Descer escadas`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Muita`, `Extrema`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `f2`,
                text: `Subir escadas`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Muita`, `Extrema`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `f3`,
                text: `Levantar-se de sentado`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Muita`, `Extrema`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `f4`,
                text: `Ficar em pé`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Muita`, `Extrema`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `f5`,
                text: `Agachar-se`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Muita`, `Extrema`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `f6`,
                text: `Caminhar em superfície plana`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Muita`, `Extrema`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `f7`,
                text: `Entrar e sair do carro`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Muita`, `Extrema`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `f8`,
                text: `Fazer compras`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Muita`, `Extrema`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `f9`,
                text: `Colocar meias`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Muita`, `Extrema`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `f10`,
                text: `Tirar meias`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Muita`, `Extrema`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `f11`,
                text: `Deitar na cama`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Muita`, `Extrema`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `f12`,
                text: `Sair da cama`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Muita`, `Extrema`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `f13`,
                text: `Sentar no vaso sanitário`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Muita`, `Extrema`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `f14`,
                text: `Tarefas domésticas pesadas`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Muita`, `Extrema`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `f15`,
                text: `Tarefas domésticas leves`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Muita`, `Extrema`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `f16`,
                text: `Sentar`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Muita`, `Extrema`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `f17`,
                text: `Arrumar a cama`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Muita`, `Extrema`],
                scores: [0, 1, 2, 3, 4]
            }]
        }],
        calculate: e => Object.values(e).reduce((e, t) => e + t, 0)
    },
    faam: {
        id: `faam`,
        name: `FAAM — Foot and Ankle Ability Measure`,
        region: `Tornozelo/Pé`,
        color: `#3fb950`,
        icon: `🦶`,
        description: `Foot and Ankle Ability Measure — capacidade funcional do tornozelo/pé.`,
        score_info: `AVD: 0–84 pts. Esporte: 0–32 pts. Quanto maior, melhor.`,
        sections: [{
            title: `Atividades da Vida Diária`,
            questions: [{
                id: `a1`,
                text: `Ficar em pé`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `a2`,
                text: `Caminhar em superfície plana`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `a3`,
                text: `Caminhar sem sapatos`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `a4`,
                text: `Subir ladeiras`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `a5`,
                text: `Descer ladeiras`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `a6`,
                text: `Subir escadas`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `a7`,
                text: `Descer escadas`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `a8`,
                text: `Caminhar em superfície irregular`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `a9`,
                text: `Entrar e sair do carro`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `a10`,
                text: `Ir ao supermercado`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `a11`,
                text: `Sair da cama`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `a12`,
                text: `Tarefas domésticas leves`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `a13`,
                text: `Atividades recreativas leves`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `a14`,
                text: `Cuidados pessoais`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `a15`,
                text: `Trabalho leve a moderado`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `a16`,
                text: `Trabalho pesado`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `a17`,
                text: `Atividades recreativas moderadas`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `a18`,
                text: `Agachar-se`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `a19`,
                text: `Torcer/girar o tornozelo`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `a20`,
                text: `Ajoelhar-se`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `a21`,
                text: `Correr em superfície plana`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }]
        }, {
            title: `Esporte`,
            questions: [{
                id: `s1`,
                text: `Correr`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `s2`,
                text: `Saltar`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `s3`,
                text: `Aterrissar após um salto`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `s4`,
                text: `Iniciar e parar rapidamente`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `s5`,
                text: `Cortar/mudar de direção`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `s6`,
                text: `Atividades de baixo impacto`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `s7`,
                text: `Praticar o esporte desejado`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }, {
                id: `s8`,
                text: `Participar do esporte no mesmo nível que antes`,
                options: [`Sem dificuldade`, `Pouca dificuldade`, `Dificuldade moderada`, `Dificuldade intensa`, `Incapaz`],
                scores: [4, 3, 2, 1, 0]
            }]
        }],
        calculate: e => {
            let t = [`a1`, `a2`, `a3`, `a4`, `a5`, `a6`, `a7`, `a8`, `a9`, `a10`, `a11`, `a12`, `a13`, `a14`, `a15`, `a16`, `a17`, `a18`, `a19`, `a20`, `a21`],
                n = [`s1`, `s2`, `s3`, `s4`, `s5`, `s6`, `s7`, `s8`],
                r = t.reduce((t, n) => t + (e[n] ?? 0), 0),
                i = n.reduce((t, n) => t + (e[n] ?? 0), 0);
            return {
                avd: r,
                sport: i,
                avdPct: Math.round(r / 84 * 100),
                sportPct: Math.round(i / 32 * 100)
            }
        }
    },
    dash: {
        id: `dash`,
        name: `DASH`,
        region: `MMSS`,
        color: `#d29922`,
        icon: `💪`,
        description: `Disabilities of the Arm, Shoulder and Hand — incapacidade dos membros superiores.`,
        score_info: `0–100 pts. Quanto maior, maior a incapacidade.`,
        sections: [{
            title: `Função Física`,
            questions: [{
                id: `d1`,
                text: `Abrir um frasco novo ou apertado`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Intensa`, `Incapaz`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `d2`,
                text: `Escrever`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Intensa`, `Incapaz`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `d3`,
                text: `Girar uma chave`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Intensa`, `Incapaz`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `d4`,
                text: `Preparar uma refeição`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Intensa`, `Incapaz`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `d5`,
                text: `Empurrar uma porta pesada`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Intensa`, `Incapaz`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `d6`,
                text: `Colocar objeto em prateleira acima da cabeça`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Intensa`, `Incapaz`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `d7`,
                text: `Tarefas domésticas pesadas`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Intensa`, `Incapaz`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `d8`,
                text: `Cuidar do jardim`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Intensa`, `Incapaz`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `d9`,
                text: `Arrumar a cama`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Intensa`, `Incapaz`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `d10`,
                text: `Carregar uma sacola de compras`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Intensa`, `Incapaz`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `d11`,
                text: `Carregar objeto pesado (>5kg)`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Intensa`, `Incapaz`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `d12`,
                text: `Trocar uma lâmpada acima da cabeça`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Intensa`, `Incapaz`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `d13`,
                text: `Lavar ou secar o cabelo`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Intensa`, `Incapaz`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `d14`,
                text: `Lavar as costas`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Intensa`, `Incapaz`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `d15`,
                text: `Vestir um suéter`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Intensa`, `Incapaz`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `d16`,
                text: `Usar uma faca para cortar alimentos`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Intensa`, `Incapaz`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `d17`,
                text: `Atividades recreativas com pouco esforço`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Intensa`, `Incapaz`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `d18`,
                text: `Atividades recreativas com esforço no braço`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Intensa`, `Incapaz`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `d19`,
                text: `Atividades com movimento livre do braço`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Intensa`, `Incapaz`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `d20`,
                text: `Transporte`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Intensa`, `Incapaz`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `d21`,
                text: `Atividade sexual`,
                options: [`Sem dificuldade`, `Pouca`, `Moderada`, `Intensa`, `Incapaz`],
                scores: [1, 2, 3, 4, 5]
            }]
        }, {
            title: `Sintomas (última semana)`,
            questions: [{
                id: `s1`,
                text: `Intensidade da dor no braço, ombro ou mão`,
                options: [`Nenhuma`, `Leve`, `Moderada`, `Intensa`, `Extrema`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `s2`,
                text: `Dor ao realizar atividades específicas`,
                options: [`Nenhuma`, `Leve`, `Moderada`, `Intensa`, `Extrema`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `s3`,
                text: `Formigamento`,
                options: [`Nenhum`, `Leve`, `Moderado`, `Intenso`, `Extremo`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `s4`,
                text: `Fraqueza no braço, ombro ou mão`,
                options: [`Nenhuma`, `Leve`, `Moderada`, `Intensa`, `Extrema`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `s5`,
                text: `Rigidez no braço, ombro ou mão`,
                options: [`Nenhuma`, `Leve`, `Moderada`, `Intensa`, `Extrema`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `s6`,
                text: `Dificuldade para dormir pela dor`,
                options: [`Nenhuma`, `Pouca`, `Moderada`, `Muita`, `Incapaz de dormir`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `s7`,
                text: `Sentiu-se menos capaz por causa do problema?`,
                options: [`Discordo totalmente`, `Discordo`, `Neutro`, `Concordo`, `Concordo totalmente`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `s8`,
                text: `Dificuldade no trabalho habitual?`,
                options: [`Nenhuma`, `Pouca`, `Moderada`, `Muita`, `Não consegui`],
                scores: [1, 2, 3, 4, 5]
            }, {
                id: `s9`,
                text: `Dificuldade no hobby/lazer?`,
                options: [`Nenhuma`, `Pouca`, `Moderada`, `Muita`, `Não consegui`],
                scores: [1, 2, 3, 4, 5]
            }]
        }],
        calculate: e => {
            let t = Object.values(e);
            return Math.round((t.reduce((e, t) => e + t, 0) / t.length - 1) * 25)
        }
    },
    startback: {
        id: `startback`,
        name: `STarT Back`,
        region: `Coluna`,
        color: `#f85149`,
        icon: `🩻`,
        description: `STarT Back Screening Tool — triagem de prognóstico para dor lombar.`,
        score_info: `Total 0–9 pts. Psicossocial 0–5. Classifica: Baixo / Médio / Alto risco.`,
        sections: [{
            title: `Últimos 14 dias`,
            questions: [{
                id: `q1`,
                text: `Minha dor nas costas se espalhou para a(s) perna(s) pelo menos uma vez`,
                options: [`Concordo`, `Discordo`],
                scores: [1, 0]
            }, {
                id: `q2`,
                text: `Tive dor no ombro ou no pescoço pelo menos uma vez`,
                options: [`Concordo`, `Discordo`],
                scores: [1, 0]
            }, {
                id: `q3`,
                text: `Só tenho caminhado pequenas distâncias por causa das costas`,
                options: [`Concordo`, `Discordo`],
                scores: [1, 0]
            }, {
                id: `q4`,
                text: `Me vesti mais devagar do que o habitual pelas costas`,
                options: [`Concordo`, `Discordo`],
                scores: [1, 0]
            }, {
                id: `q5`,
                text: `Não é seguro para mim ser fisicamente ativo(a)`,
                options: [`Concordo`, `Discordo`],
                scores: [1, 0]
            }, {
                id: `q6`,
                text: `Pensamentos preocupantes têm passado pela minha cabeça`,
                options: [`Concordo`, `Discordo`],
                scores: [1, 0]
            }, {
                id: `q7`,
                text: `Sinto que minha dor nas costas é terrível e nunca vai melhorar`,
                options: [`Concordo`, `Discordo`],
                scores: [1, 0]
            }, {
                id: `q8`,
                text: `Em geral, não tenho aproveitado as coisas boas da vida`,
                options: [`Concordo`, `Discordo`],
                scores: [1, 0]
            }, {
                id: `q9`,
                text: `A dor nas costas me incomodou nas últimas 2 semanas`,
                options: [`Nada`, `Pouco`, `Moderadamente`, `Muito`, `Extremamente`],
                scores: [0, 0, 0, 0, 1]
            }]
        }],
        calculate: e => {
            let t = [`q5`, `q6`, `q7`, `q8`, `q9`],
                n = Object.values(e).reduce((e, t) => e + t, 0),
                r = t.reduce((t, n) => t + (e[n] ?? 0), 0),
                i = `Baixo`;
            return n >= 4 && r >= 4 ? i = `Alto` : n >= 4 && (i = `Médio`), {
                total: n,
                psychosocial: r,
                risk: i
            }
        }
    },
    ffir: {
        id: `ffir`,
        name: `FFI-R — Foot Function Index Revised`,
        region: `Tornozelo/Pé`,
        color: `#34D399`,
        icon: `🦶`,
        description: `Foot Function Index-Revised — avalia dor e incapacidade funcional do pé.`,
        score_info: `0–100 pts por subescala. Quanto maior, maior a disfunção.`,
        sections: [{
            title: `Dor no Pé`,
            questions: [{
                id: `p1`,
                text: `Qual a intensidade da sua dor no pé pela manhã ao dar os primeiros passos?`,
                options: [`Sem dor`, `Dor leve`, `Dor moderada`, `Dor intensa`, `Dor insuportável`],
                scores: [0, 25, 50, 75, 100]
            }, {
                id: `p2`,
                text: `Qual a intensidade da sua dor no pé no final do dia?`,
                options: [`Sem dor`, `Dor leve`, `Dor moderada`, `Dor intensa`, `Dor insuportável`],
                scores: [0, 25, 50, 75, 100]
            }, {
                id: `p3`,
                text: `Qual a intensidade da sua dor no pé ao caminhar descalço?`,
                options: [`Sem dor`, `Dor leve`, `Dor moderada`, `Dor intensa`, `Dor insuportável`],
                scores: [0, 25, 50, 75, 100]
            }, {
                id: `p4`,
                text: `Qual a intensidade da sua dor no pé ao ficar em pé descalço?`,
                options: [`Sem dor`, `Dor leve`, `Dor moderada`, `Dor intensa`, `Dor insuportável`],
                scores: [0, 25, 50, 75, 100]
            }, {
                id: `p5`,
                text: `Qual a intensidade da sua dor no pé ao caminhar com sapatos?`,
                options: [`Sem dor`, `Dor leve`, `Dor moderada`, `Dor intensa`, `Dor insuportável`],
                scores: [0, 25, 50, 75, 100]
            }, {
                id: `p6`,
                text: `Qual a intensidade da sua dor no pé ao ficar em pé com sapatos?`,
                options: [`Sem dor`, `Dor leve`, `Dor moderada`, `Dor intensa`, `Dor insuportável`],
                scores: [0, 25, 50, 75, 100]
            }, {
                id: `p7`,
                text: `Qual a intensidade da sua dor no pé ao final de uma caminhada?`,
                options: [`Sem dor`, `Dor leve`, `Dor moderada`, `Dor intensa`, `Dor insuportável`],
                scores: [0, 25, 50, 75, 100]
            }, {
                id: `p8`,
                text: `Qual a intensidade da sua dor no pé quando você está de pé a maior parte do dia?`,
                options: [`Sem dor`, `Dor leve`, `Dor moderada`, `Dor intensa`, `Dor insuportável`],
                scores: [0, 25, 50, 75, 100]
            }, {
                id: `p9`,
                text: `Qual a intensidade da sua dor no pé ao subir escadas?`,
                options: [`Sem dor`, `Dor leve`, `Dor moderada`, `Dor intensa`, `Dor insuportável`],
                scores: [0, 25, 50, 75, 100]
            }]
        }, {
            title: `Incapacidade`,
            questions: [{
                id: `i1`,
                text: `Quão difícil é para você caminhar dentro de casa?`,
                options: [`Nenhuma dificuldade`, `Pouca`, `Moderada`, `Muita`, `Incapaz`],
                scores: [0, 25, 50, 75, 100]
            }, {
                id: `i2`,
                text: `Quão difícil é para você caminhar fora de casa em terreno plano?`,
                options: [`Nenhuma dificuldade`, `Pouca`, `Moderada`, `Muita`, `Incapaz`],
                scores: [0, 25, 50, 75, 100]
            }, {
                id: `i3`,
                text: `Quão difícil é para você caminhar mais de 500 metros?`,
                options: [`Nenhuma dificuldade`, `Pouca`, `Moderada`, `Muita`, `Incapaz`],
                scores: [0, 25, 50, 75, 100]
            }, {
                id: `i4`,
                text: `Quão difícil é para você subir escadas?`,
                options: [`Nenhuma dificuldade`, `Pouca`, `Moderada`, `Muita`, `Incapaz`],
                scores: [0, 25, 50, 75, 100]
            }, {
                id: `i5`,
                text: `Quão difícil é para você descer escadas?`,
                options: [`Nenhuma dificuldade`, `Pouca`, `Moderada`, `Muita`, `Incapaz`],
                scores: [0, 25, 50, 75, 100]
            }, {
                id: `i6`,
                text: `Quão difícil é para você ficar em pé nas pontas dos pés?`,
                options: [`Nenhuma dificuldade`, `Pouca`, `Moderada`, `Muita`, `Incapaz`],
                scores: [0, 25, 50, 75, 100]
            }, {
                id: `i7`,
                text: `Quão difícil é para você levantar de uma cadeira?`,
                options: [`Nenhuma dificuldade`, `Pouca`, `Moderada`, `Muita`, `Incapaz`],
                scores: [0, 25, 50, 75, 100]
            }]
        }],
        calculate: e => {
            let t = [`p1`, `p2`, `p3`, `p4`, `p5`, `p6`, `p7`, `p8`, `p9`],
                n = [`i1`, `i2`, `i3`, `i4`, `i5`, `i6`, `i7`],
                r = Math.round(t.reduce((t, n) => t + (e[n] ?? 0), 0) / t.length),
                i = Math.round(n.reduce((t, n) => t + (e[n] ?? 0), 0) / n.length);
            return {
                dor: r,
                inc: i,
                total: Math.round((r + i) / 2)
            }
        }
    },
    fhsq: {
        id: `fhsq`,
        name: `FHSQ — Foot Health Status Questionnaire`,
        region: `Tornozelo/Pé`,
        color: `#6EE7B7`,
        icon: `🦶`,
        description: `Foot Health Status Questionnaire — avalia saúde do pé em dor, função, calçado e saúde geral.`,
        score_info: `0–100 pts por domínio. Quanto maior, melhor a saúde do pé.`,
        sections: [{
            title: `Dor no Pé`,
            questions: [{
                id: `fh1`,
                text: `Com que frequência você sentiu dor no(s) pé(s) durante a última semana?`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [100, 75, 50, 25, 0]
            }, {
                id: `fh2`,
                text: `A dor no(s) pé(s) durou quanto tempo?`,
                options: [`Nada do tempo`, `Pouco do tempo`, `Metade do tempo`, `A maior parte do tempo`, `Todo o tempo`],
                scores: [100, 75, 50, 25, 0]
            }, {
                id: `fh3`,
                text: `Como você descreveria a dor no(s) pé(s) durante a última semana?`,
                options: [`Nenhuma dor`, `Muito fraca`, `Fraca`, `Moderada`, `Intensa`],
                scores: [100, 75, 50, 25, 0]
            }]
        }, {
            title: `Função do Pé`,
            questions: [{
                id: `fh4`,
                text: `Você teve dificuldade em caminhar em superfícies planas?`,
                options: [`Nenhuma dificuldade`, `Pouca`, `Moderada`, `Muita`, `Incapaz`],
                scores: [100, 75, 50, 25, 0]
            }, {
                id: `fh5`,
                text: `Você teve dificuldade em subir ou descer escadas?`,
                options: [`Nenhuma dificuldade`, `Pouca`, `Moderada`, `Muita`, `Incapaz`],
                scores: [100, 75, 50, 25, 0]
            }, {
                id: `fh6`,
                text: `Você teve dificuldade em se levantar de uma cadeira?`,
                options: [`Nenhuma dificuldade`, `Pouca`, `Moderada`, `Muita`, `Incapaz`],
                scores: [100, 75, 50, 25, 0]
            }, {
                id: `fh7`,
                text: `Você teve dificuldade em ficar em pé?`,
                options: [`Nenhuma dificuldade`, `Pouca`, `Moderada`, `Muita`, `Incapaz`],
                scores: [100, 75, 50, 25, 0]
            }]
        }, {
            title: `Calçado`,
            questions: [{
                id: `fh8`,
                text: `Você teve dificuldade para encontrar calçados confortáveis?`,
                options: [`Nenhuma dificuldade`, `Pouca`, `Moderada`, `Muita`, `Incapaz de encontrar`],
                scores: [100, 75, 50, 25, 0]
            }, {
                id: `fh9`,
                text: `Você usou calçados especiais ou modificados por causa dos seus pés?`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [100, 75, 50, 25, 0]
            }]
        }, {
            title: `Saúde Geral do Pé`,
            questions: [{
                id: `fh10`,
                text: `Como você avalia sua saúde geral do pé?`,
                options: [`Excelente`, `Muito boa`, `Boa`, `Regular`, `Ruim`],
                scores: [100, 75, 50, 25, 0]
            }, {
                id: `fh11`,
                text: `Os seus pés interferem nas suas atividades diárias?`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [100, 75, 50, 25, 0]
            }]
        }],
        calculate: e => {
            let t = [`fh1`, `fh2`, `fh3`],
                n = [`fh4`, `fh5`, `fh6`, `fh7`],
                r = [`fh8`, `fh9`],
                i = [`fh10`, `fh11`],
                a = t => Math.round(t.reduce((t, n) => t + (e[n] ?? 0), 0) / t.length);
            return {
                dor: a(t),
                func: a(n),
                calc: a(r),
                sg: a(i),
                total: a([...t, ...n, ...r, ...i])
            }
        }
    },
    oswestry: {
        id: `oswestry`,
        name: `Oswestry`,
        region: `Coluna`,
        color: `#F87171`,
        icon: `🩻`,
        description: `Oswestry Disability Index — avalia o grau de incapacidade funcional em pacientes com dor lombar.`,
        score_info: `0–100%. 0–20% incapacidade mínima, 21–40% moderada, 41–60% intensa, 61–80% muito intensa, 81–100% total.`,
        sections: [{
            title: `Questões`,
            questions: [{
                id: `o1`,
                text: `Intensidade da dor`,
                options: [`Nenhuma dor no momento`, `A dor é muito leve no momento`, `A dor é moderada no momento`, `A dor é razoavelmente intensa no momento`, `A dor é muito intensa no momento`, `A dor é a pior imaginável no momento`],
                scores: [0, 1, 2, 3, 4, 5]
            }, {
                id: `o2`,
                text: `Cuidados pessoais (lavar-se, vestir-se, etc.)`,
                options: [`Cuido de mim normalmente sem causar dor extra`, `Cuido de mim normalmente, mas isso causa dor extra`, `É doloroso cuidar de mim e sou lento e cuidadoso`, `Preciso de alguma ajuda, mas consigo fazer a maior parte`, `Preciso de ajuda todos os dias na maioria dos cuidados`, `Não me visto, lavo com dificuldade e fico na cama`],
                scores: [0, 1, 2, 3, 4, 5]
            }, {
                id: `o3`,
                text: `Levantar objetos`,
                options: [`Levanto objetos pesados sem dor extra`, `Levanto objetos pesados, mas causa dor extra`, `A dor me impede de levantar objetos pesados do chão`, `A dor me impede de levantar objetos pesados, mas consigo se estiverem em boa posição`, `Só levanto objetos muito leves`, `Não consigo levantar nem carregar nada`],
                scores: [0, 1, 2, 3, 4, 5]
            }, {
                id: `o4`,
                text: `Andar`,
                options: [`A dor não me impede de andar qualquer distância`, `A dor me impede de andar mais de 1,5 km`, `A dor me impede de andar mais de 500 metros`, `A dor me impede de andar mais de 100 metros`, `Só ando com bengala ou muletas`, `Fico na cama a maior parte do tempo e preciso arrastar-me para o banheiro`],
                scores: [0, 1, 2, 3, 4, 5]
            }, {
                id: `o5`,
                text: `Sentar`,
                options: [`Posso sentar em qualquer cadeira pelo tempo que quiser`, `Posso sentar em minha cadeira favorita pelo tempo que quiser`, `A dor me impede de ficar sentado por mais de 1 hora`, `A dor me impede de ficar sentado por mais de 30 minutos`, `A dor me impede de ficar sentado por mais de 10 minutos`, `A dor me impede de sentar`],
                scores: [0, 1, 2, 3, 4, 5]
            }, {
                id: `o6`,
                text: `Ficar em pé`,
                options: [`Posso ficar em pé pelo tempo que quiser sem dor extra`, `Tenho dor extra quando fico em pé, mas isso não aumenta com o tempo`, `A dor me impede de ficar em pé por mais de 1 hora`, `A dor me impede de ficar em pé por mais de 30 minutos`, `A dor me impede de ficar em pé por mais de 10 minutos`, `A dor me impede de ficar em pé`],
                scores: [0, 1, 2, 3, 4, 5]
            }, {
                id: `o7`,
                text: `Dormir`,
                options: [`Meu sono nunca é perturbado pela dor`, `Meu sono é perturbado ocasionalmente`, `Durmo menos de 6 horas por causa da dor`, `Durmo menos de 4 horas por causa da dor`, `Durmo menos de 2 horas por causa da dor`, `A dor me impede de dormir`],
                scores: [0, 1, 2, 3, 4, 5]
            }, {
                id: `o8`,
                text: `Vida sexual (se aplicável)`,
                options: [`Minha vida sexual é normal e não causa dor extra`, `Minha vida sexual é normal, mas causa dor extra`, `Minha vida sexual é quase normal, mas é muito dolorosa`, `Minha vida sexual é seriamente limitada pela dor`, `Minha vida sexual está quase ausente por causa da dor`, `A dor me impede de ter vida sexual`],
                scores: [0, 1, 2, 3, 4, 5]
            }, {
                id: `o9`,
                text: `Vida social`,
                options: [`Minha vida social é normal e não causa dor extra`, `Minha vida social é normal, mas aumenta o nível de dor`, `A dor não tem efeito significativo na minha vida social, exceto limitar interesses mais energéticos`, `A dor restringiu minha vida social e não saio com tanta frequência`, `A dor restringiu minha vida social ao lar`, `Não tenho vida social por causa da dor`],
                scores: [0, 1, 2, 3, 4, 5]
            }, {
                id: `o10`,
                text: `Viagens`,
                options: [`Posso viajar para qualquer lugar sem dor extra`, `Posso viajar para qualquer lugar, mas causa dor extra`, `A dor é intensa, mas consigo fazer viagens acima de 2 horas`, `A dor me restringe a viagens abaixo de 1 hora`, `A dor me restringe a viagens curtas e necessárias abaixo de 30 minutos`, `A dor me impede de viajar, exceto para receber tratamento`],
                scores: [0, 1, 2, 3, 4, 5]
            }]
        }],
        calculate: e => {
            let t = Object.values(e).reduce((e, t) => e + t, 0),
                n = Math.round(t / 50 * 100),
                r = ``;
            return r = n <= 20 ? `Incapacidade mínima` : n <= 40 ? `Incapacidade moderada` : n <= 60 ? `Incapacidade intensa` : n <= 80 ? `Incapacidade muito intensa` : `Incapacidade total`, {
                pct: n,
                total: t,
                level: r
            }
        }
    },
    pcs: {
        id: `pcs`,
        name: `PCS — Pain Catastrophizing Scale`,
        region: `Dor e Psicossocial`,
        color: `#EC4899`,
        icon: `🧠`,
        description: `Pain Catastrophizing Scale — avalia o grau de catastrofização da dor.`,
        score_info: `0–52 pts. ≥30 indica catastrofização clinicamente relevante. Quanto maior, maior a catastrofização.`,
        sections: [{
            title: `Questões`,
            questions: [{
                id: `p1`,
                text: `Fico preocupado o tempo todo se a dor vai acabar`,
                options: [`Nenhum pouco`, `Em algum grau`, `De forma moderada`, `Em grande medida`, `O tempo todo`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `p2`,
                text: `Sinto que não consigo mais continuar`,
                options: [`Nenhum pouco`, `Em algum grau`, `De forma moderada`, `Em grande medida`, `O tempo todo`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `p3`,
                text: `É terrível e sinto que nunca vai melhorar`,
                options: [`Nenhum pouco`, `Em algum grau`, `De forma moderada`, `Em grande medida`, `O tempo todo`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `p4`,
                text: `É horrível e sinto que me domina`,
                options: [`Nenhum pouco`, `Em algum grau`, `De forma moderada`, `Em grande medida`, `O tempo todo`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `p5`,
                text: `Sinto que não aguento mais`,
                options: [`Nenhum pouco`, `Em algum grau`, `De forma moderada`, `Em grande medida`, `O tempo todo`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `p6`,
                text: `Fico com medo que a dor piore`,
                options: [`Nenhum pouco`, `Em algum grau`, `De forma moderada`, `Em grande medida`, `O tempo todo`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `p7`,
                text: `Fico pensando em outras experiências de dor que tive`,
                options: [`Nenhum pouco`, `Em algum grau`, `De forma moderada`, `Em grande medida`, `O tempo todo`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `p8`,
                text: `Desejo muito que a dor vá embora`,
                options: [`Nenhum pouco`, `Em algum grau`, `De forma moderada`, `Em grande medida`, `O tempo todo`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `p9`,
                text: `Não consigo parar de pensar na dor`,
                options: [`Nenhum pouco`, `Em algum grau`, `De forma moderada`, `Em grande medida`, `O tempo todo`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `p10`,
                text: `Fico pensando o quanto dói`,
                options: [`Nenhum pouco`, `Em algum grau`, `De forma moderada`, `Em grande medida`, `O tempo todo`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `p11`,
                text: `Fico pensando o quanto quero que a dor pare`,
                options: [`Nenhum pouco`, `Em algum grau`, `De forma moderada`, `Em grande medida`, `O tempo todo`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `p12`,
                text: `Não há nada que eu possa fazer para reduzir a intensidade da dor`,
                options: [`Nenhum pouco`, `Em algum grau`, `De forma moderada`, `Em grande medida`, `O tempo todo`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `p13`,
                text: `Me pergunto se algo sério pode acontecer`,
                options: [`Nenhum pouco`, `Em algum grau`, `De forma moderada`, `Em grande medida`, `O tempo todo`],
                scores: [0, 1, 2, 3, 4]
            }]
        }],
        calculate: e => {
            let t = Object.values(e).reduce((e, t) => e + t, 0);
            return {
                total: t,
                level: t >= 30 ? `Catastrofização relevante` : t >= 20 ? `Moderada` : t >= 10 ? `Leve` : `Mínima`
            }
        }
    },
    tsk: {
        id: `tsk`,
        name: `TSK-11 — Escala de Cinesiofobia de Tampa`,
        region: `Dor e Psicossocial`,
        color: `#F472B6`,
        icon: `🧠`,
        description: `Tampa Scale of Kinesiophobia — avalia o medo de movimento e de nova lesão.`,
        score_info: `11–44 pts. Quanto maior, maior a cinesiofobia. Ponto de corte ≥17 indica cinesiofobia clinicamente relevante.`,
        sections: [{
            title: `Questões`,
            questions: [{
                id: `t1`,
                text: `Tenho medo de me machucar se me exercitar`,
                options: [`Discordo totalmente`, `Discordo`, `Concordo`, `Concordo totalmente`],
                scores: [1, 2, 3, 4]
            }, {
                id: `t2`,
                text: `Se eu tentasse superar a dor, ela aumentaria`,
                options: [`Discordo totalmente`, `Discordo`, `Concordo`, `Concordo totalmente`],
                scores: [1, 2, 3, 4]
            }, {
                id: `t3`,
                text: `Meu corpo está me dizendo que tenho algo perigosamente errado`,
                options: [`Discordo totalmente`, `Discordo`, `Concordo`, `Concordo totalmente`],
                scores: [1, 2, 3, 4]
            }, {
                id: `t4`,
                text: `A dor sempre significa que eu machuquei meu corpo`,
                options: [`Discordo totalmente`, `Discordo`, `Concordo`, `Concordo totalmente`],
                scores: [1, 2, 3, 4]
            }, {
                id: `t5`,
                text: `Não seria seguro para mim me exercitar`,
                options: [`Discordo totalmente`, `Discordo`, `Concordo`, `Concordo totalmente`],
                scores: [1, 2, 3, 4]
            }, {
                id: `t6`,
                text: `A dor me diz quando parar o exercício para não me machucar`,
                options: [`Discordo totalmente`, `Discordo`, `Concordo`, `Concordo totalmente`],
                scores: [1, 2, 3, 4]
            }, {
                id: `t7`,
                text: `Simplesmente não é seguro tentar com essa dor`,
                options: [`Discordo totalmente`, `Discordo`, `Concordo`, `Concordo totalmente`],
                scores: [1, 2, 3, 4]
            }, {
                id: `t8`,
                text: `Não posso fazer as coisas que outras pessoas fazem porque posso me machucar`,
                options: [`Discordo totalmente`, `Discordo`, `Concordo`, `Concordo totalmente`],
                scores: [1, 2, 3, 4]
            }, {
                id: `t9`,
                text: `As pessoas não estão levando a sério minha condição médica`,
                options: [`Discordo totalmente`, `Discordo`, `Concordo`, `Concordo totalmente`],
                scores: [1, 2, 3, 4]
            }, {
                id: `t10`,
                text: `Minha condição médica está me colocando em risco o tempo todo`,
                options: [`Discordo totalmente`, `Discordo`, `Concordo`, `Concordo totalmente`],
                scores: [1, 2, 3, 4]
            }, {
                id: `t11`,
                text: `Ninguém deveria ter que fazer exercícios quando sente dor`,
                options: [`Discordo totalmente`, `Discordo`, `Concordo`, `Concordo totalmente`],
                scores: [1, 2, 3, 4]
            }]
        }],
        calculate: e => {
            let t = Object.values(e).reduce((e, t) => e + t, 0);
            return {
                total: t,
                level: t >= 17 ? `Cinesiofobia relevante` : `Sem cinesiofobia relevante`
            }
        }
    },
    csi: {
        id: `csi`,
        name: `CSI — Central Sensitization Inventory`,
        region: `Dor e Psicossocial`,
        color: `#A855F7`,
        icon: `🧠`,
        description: `Central Sensitization Inventory — rastreia sintomas associados à sensibilização central.`,
        score_info: `0–100 pts. <30 subclinico, 30–39 leve, 40–49 moderado, 50–59 intenso, ≥60 extremo.`,
        sections: [{
            title: `Questões`,
            questions: [{
                id: `c1`,
                text: `Sinto que estou com frequência muito cansado(a)`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c2`,
                text: `Sinto dor muscular em todo o corpo`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c3`,
                text: `Tenho ataques de ansiedade`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c4`,
                text: `Ranger ou apertar os dentes (bruxismo)`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c5`,
                text: `Tenho problemas com diarreia e/ou constipação`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c6`,
                text: `Preciso urinar com frequência`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c7`,
                text: `Meus músculos ficam rígidos`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c8`,
                text: `Tenho dificuldade de dormir`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c9`,
                text: `Tenho dificuldade de concentração`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c10`,
                text: `Tenho problemas de pele como ressecamento, coceira ou erupções`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c11`,
                text: `O estresse piora meus sintomas`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c12`,
                text: `Sinto-me triste ou deprimido(a)`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c13`,
                text: `Tenho baixa energia`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c14`,
                text: `Tenho tensão nos ombros ou pescoço`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c15`,
                text: `Tenho dores de cabeça frequentes`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c16`,
                text: `Tenho uma sensação de ardência na pele`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c17`,
                text: `Sou sensível à luz intensa`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c18`,
                text: `Faço muitas atividades para distrair minha dor`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c19`,
                text: `Sou sensível a odores fortes`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c20`,
                text: `Tenho sensação de formigamento ou dormência em algum lugar do corpo`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c21`,
                text: `Tenho dificuldade de engolir`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c22`,
                text: `Sou sensível ao frio ou calor`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c23`,
                text: `Sou sensível a sons altos`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c24`,
                text: `Tenho frequentemente dor de estômago`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }, {
                id: `c25`,
                text: `Tenho síndrome das pernas inquietas`,
                options: [`Nunca`, `Raramente`, `Às vezes`, `Frequentemente`, `Sempre`],
                scores: [0, 1, 2, 3, 4]
            }]
        }],
        calculate: e => {
            let t = Object.values(e).reduce((e, t) => e + t, 0);
            return {
                total: t,
                level: t >= 60 ? `Extremo` : t >= 50 ? `Intenso` : t >= 40 ? `Moderado` : t >= 30 ? `Leve` : `Subclínico`
            }
        }
    },
    fiqr: {
        id: `fiqr`,
        versao: 2,
        name: `FIQR — Fibromyalgia Impact Questionnaire`,
        region: `Dor e Psicossocial`,
        color: `#C084FC`,
        icon: `🧠`,
        description: `Fibromyalgia Impact Questionnaire Revised (Bennett 2009) — 21 itens de 0 a 10 sobre função, impacto global e sintomas nos últimos 7 dias.`,
        score_info: `0–100 pts. Função (0–30) = soma ÷ 3; Impacto global (0–20) = soma; Sintomas (0–50) = soma ÷ 2. Quanto maior, maior o impacto. <39 leve, 39–59 moderado, >59 severo.`,
        sections: [{
            title: `Função (últimos 7 dias)`,
            questions: [[`f1`, `Escovar ou pentear o cabelo`], [`f2`, `Caminhar continuamente por 20 minutos`], [`f3`, `Preparar uma refeição caseira`],
                [`f4`, `Passar aspirador, esfregar ou varrer o chão`], [`f5`, `Levantar e carregar uma sacola cheia de compras`], [`f6`, `Subir um lance de escadas`],
                [`f7`, `Trocar os lençóis da cama`], [`f8`, `Ficar sentado(a) em uma cadeira por 45 minutos`], [`f9`, `Fazer compras de supermercado`]]
                .map(([id, t]) => ({ id, text: `Nos últimos 7 dias, qual a sua dificuldade para: ${t}?`, ...escala(`Sem dificuldade`, `Muito difícil`, false) }))
        }, {
            title: `Impacto global (últimos 7 dias)`,
            questions: [
                { id: `g1`, text: `A fibromialgia me impediu de cumprir as metas da semana`, ...escala(`Nunca`, `Sempre`, false) },
                { id: `g2`, text: `Fiquei completamente dominado(a) pelos sintomas da fibromialgia`, ...escala(`Nunca`, `Sempre`, false) }
            ]
        }, {
            title: `Sintomas (últimos 7 dias)`,
            questions: [[`s1`, `Dor`, `Sem dor`, `Dor insuportável`], [`s2`, `Energia`, `Muita energia`, `Sem energia`], [`s3`, `Rigidez`, `Sem rigidez`, `Rigidez intensa`],
                [`s4`, `Qualidade do sono`, `Acordo descansado(a)`, `Acordo muito cansado(a)`], [`s5`, `Depressão`, `Não deprimido(a)`, `Muito deprimido(a)`],
                [`s6`, `Problemas de memória`, `Boa memória`, `Memória muito ruim`], [`s7`, `Ansiedade`, `Não ansioso(a)`, `Muito ansioso(a)`],
                [`s8`, `Sensibilidade ao toque`, `Sem sensibilidade`, `Muito sensível`], [`s9`, `Problemas de equilíbrio`, `Sem desequilíbrio`, `Desequilíbrio intenso`],
                [`s10`, `Sensibilidade a barulho alto, luz forte, cheiros e frio`, `Sem sensibilidade`, `Sensibilidade extrema`]]
                .map(([id, t, a, b]) => ({ id, text: `Nos últimos 7 dias, avalie: ${t}`, ...escala(a, b, false) }))
        }],
        calculate: e => {
            let t = [`f1`, `f2`, `f3`, `f4`, `f5`, `f6`, `f7`, `f8`, `f9`],
                n = [`g1`, `g2`],
                r = [`s1`, `s2`, `s3`, `s4`, `s5`, `s6`, `s7`, `s8`, `s9`, `s10`],
                soma = (l) => l.reduce((a, k) => a + (e[k] ?? 0), 0),
                i = soma(t) / 3, a = soma(n), o = soma(r) / 2,
                s = Math.round((i + a + o) * 10) / 10;
            return {
                total: s,
                level: s > 59 ? `Severo` : s >= 39 ? `Moderado` : `Leve`,
                func: Math.round(i * 10) / 10,
                global: a,
                sintomas: Math.round(o * 10) / 10
            }
        }
    }
};

const REGIOES = [{
    id: `joelho`,
    label: `Joelho`,
    icon: `🦵`,
    color: `#3B82F6`,
    qs: [`ikdc`, `lysholm`, `womac`]
}, {
    id: `quadril`,
    label: `Quadril`,
    icon: `🦴`,
    color: `#8B5CF6`,
    qs: [`womac`]
}, {
    id: `tornozelo`,
    label: `Tornozelo e Pé`,
    icon: `🦶`,
    color: `#3fb950`,
    qs: [`faam`, `ffir`, `fhsq`]
}, {
    id: `mmss`,
    label: `Membros Superiores`,
    icon: `💪`,
    color: `#d29922`,
    qs: [`dash`]
}, {
    id: `coluna`,
    label: `Coluna`,
    icon: `🩻`,
    color: `#f85149`,
    qs: [`startback`, `oswestry`]
}, {
    id: `psicossocial`,
    label: `Dor e Psicossocial`,
    icon: `🧠`,
    color: `#A855F7`,
    qs: [`pcs`, `tsk`, `csi`, `fiqr`]
}];

const GUIA = [{
    region: `Joelho`,
    icon: `🦵`,
    color: `#3B82F6`,
    qs: [{
        name: `IKDC Subjetivo`,
        indicacao: `Lesões ligamentares (LCA, LCP), lesões meniscais, condropatia patelar, pós-operatório de joelho.`,
        diferencial: `É o questionário de referência para joelho esportivo. Avalia sintomas, função e atividade esportiva. Ideal quando o objetivo é medir retorno ao esporte.`,
        destaque: `Mais usado em pesquisa e em pacientes fisicamente ativos.`
    }, {
        name: `Lysholm`,
        indicacao: `Instabilidade ligamentar, lesões do LCA e menisco, joelho com sensação de falseio.`,
        diferencial: `Foca em instabilidade e bloqueio do joelho. Mais simples e rápido que o IKDC. Boa opção para acompanhamento de pós-operatório de LCA.`,
        destaque: `Classifica o resultado em excelente, bom, regular ou ruim — fácil de comunicar ao paciente.`
    }, {
        name: `WOMAC`,
        indicacao: `Osteoartrite de joelho e quadril. Pacientes mais velhos com dor crônica e limitação funcional.`,
        diferencial: `Avalia especificamente dor, rigidez e função em osteoartrite. Não é indicado para pacientes jovens ou esportivos — use IKDC ou Lysholm nesses casos.`,
        destaque: `Padrão ouro para osteoartrite. Muito usado em estudos de prótese de joelho.`
    }]
}, {
    region: `Quadril`,
    icon: `🦴`,
    color: `#8B5CF6`,
    qs: [{
        name: `WOMAC`,
        indicacao: `Osteoartrite de quadril. Pacientes com dor, rigidez matinal e dificuldade em AVDs.`,
        diferencial: `Único questionário disponível para quadril no app. Avalia três domínios: dor, rigidez e função física.`,
        destaque: `Amplamente validado e utilizado em estudos de prótese total de quadril.`
    }]
}, {
    region: `Tornozelo e Pé`,
    icon: `🦶`,
    color: `#22C55E`,
    qs: [{
        name: `FAAM — Foot and Ankle Ability Measure`,
        indicacao: `Qualquer condição musculoesquelética do tornozelo e pé: entorse, tendinopatia, instabilidade crônica.`,
        diferencial: `Tem duas subescalas: AVD e Esporte. Ideal para pacientes ativos. É o mais recomendado pela literatura atual para pesquisa.`,
        destaque: `Melhor escolha para pacientes esportivos ou quando se deseja avaliar retorno ao esporte.`
    }, {
        name: `FFI-R — Foot Function Index Revised`,
        indicacao: `Fasciopatia plantar, metatarsalgia, dor plantar crônica, pós-operatório de pé.`,
        diferencial: `Foca especificamente em dor e incapacidade do pé. Mais sensível para condições dolorosas da região plantar que o FAAM.`,
        destaque: `Melhor escolha para fasciopatia plantar e condições com dor como sintoma principal.`
    }, {
        name: `FHSQ — Foot Health Status Questionnaire`,
        indicacao: `Avaliação geral da saúde do pé. Pacientes com dificuldade para calçar sapatos, dor difusa ou limitação geral.`,
        diferencial: `Avalia quatro domínios: dor, função, calçado e saúde geral do pé. Mais abrangente que os outros. Inclui impacto na qualidade de vida.`,
        destaque: `Melhor para uma visão global da saúde do pé, especialmente quando o calçado é um fator relevante.`
    }]
}, {
    region: `Membros Superiores`,
    icon: `💪`,
    color: `#EAB308`,
    qs: [{
        name: `DASH`,
        indicacao: `Qualquer condição do membro superior: ombro, cotovelo, punho e mão. Epicondilite, síndrome do manguito rotador, tendinites, pós-operatório.`,
        diferencial: `Questionário regional — avalia o membro superior como um todo, não uma articulação específica. Versátil e amplamente validado.`,
        destaque: `Padrão ouro para membros superiores. Existe também a versão QuickDASH com 11 itens para uso mais rápido.`
    }]
}, {
    region: `Coluna`,
    icon: `🩻`,
    color: `#EF4444`,
    qs: [{
        name: `STarT Back`,
        indicacao: `Dor lombar aguda ou crônica. Triagem de risco de cronificação.`,
        diferencial: `Não mede função — classifica o risco de cronificação em baixo, médio ou alto. Inclui fatores psicossociais. Ideal para o início do tratamento.`,
        destaque: `Use no primeiro atendimento para direcionar a abordagem terapêutica. Não substitui um questionário funcional.`
    }, {
        name: `Oswestry`,
        indicacao: `Dor lombar crônica, hérnias discais, estenose, pós-operatório de coluna.`,
        diferencial: `Mede o grau de incapacidade funcional. Avalia como a dor lombar impacta as AVDs. Complementar ao STarT Back.`,
        destaque: `Use após o STarT Back para quantificar o nível de incapacidade. Classifica de mínima a total.`
    }]
}, {
    region: `Dor e Psicossocial`,
    icon: `🧠`,
    color: `#A855F7`,
    qs: [{
        name: `PCS — Pain Catastrophizing Scale`,
        indicacao: `Dor crônica de qualquer origem, lombalgia, fibromialgia, pós-operatório com dor persistente.`,
        diferencial: `Avalia catastrofização — pensamentos negativos amplificados sobre a dor. Pacientes com score alto tendem a ter pior prognóstico e respondem melhor a abordagens cognitivo-comportamentais.`,
        destaque: `Use em qualquer paciente com dor crônica. Score ≥30 indica necessidade de abordagem psicossocial.`
    }, {
        name: `TSK-11 — Escala de Cinesiofobia de Tampa`,
        indicacao: `Dor crônica, lombalgia, pós-operatório, pacientes que evitam movimento por medo de machucar.`,
        diferencial: `Avalia cinesiofobia — medo de movimento. Diferente da PCS que avalia pensamentos, a TSK avalia o comportamento de evitação. Muito importante em reabilitação.`,
        destaque: `Pacientes com score alto precisam de abordagem de exposição gradual ao movimento antes de qualquer exercício.`
    }, {
        name: `CSI — Central Sensitization Inventory`,
        indicacao: `Suspeita de sensibilização central: dor generalizada, alodinia, hiperalgesia, dor desproporcional ao dano tecidual.`,
        diferencial: `Rastreia sensibilização central em qualquer condição — não é específico para fibromialgia. Score ≥40 indica sensibilização central moderada a severa.`,
        destaque: `Use quando a dor parece desproporcional ao achado clínico. Orienta abordagem multimodal.`
    }, {
        name: `FIQR — Fibromyalgia Impact Questionnaire`,
        indicacao: `Fibromialgia diagnosticada ou fortemente suspeitada. Avaliação inicial e acompanhamento do tratamento.`,
        diferencial: `Específico para fibromialgia. Avalia função, impacto global e sintomas. Não use como rastreio — só aplique quando há diagnóstico estabelecido.`,
        destaque: `Padrão ouro para fibromialgia. Score >59 indica impacto severo e necessidade de abordagem intensiva.`
    }]
}];

// ─── texto curto do resultado (vai para patients/{id}.evals[].score) ─────
// Corrige o MQ antigo, que gravava "[object Object] pts" no Oswestry, PCS,
// TSK e CSI.
function resumo(qid, r) {
  if (r == null) return "";
  if (typeof r === "number") return `${String(r).replace(".", ",")} pts`;
  switch (qid) {
    case "faam": return `AVD ${r.avdPct}% / Esp ${r.sportPct}%`;
    case "startback": return `Risco ${r.risk} (${r.total}/9)`;
    case "ffir": return `Total:${r.total} Dor:${r.dor} Inc:${r.inc}`;
    case "fhsq": return `Total:${r.total}`;
    case "oswestry": return `${r.pct}% · ${r.level}`;
    case "pcs": case "tsk": case "csi": return `${r.total} pts · ${r.level}`;
    case "fiqr": return `${String(r.total).replace(".", ",")} pts · ${r.level}`;
  }
  return "";
}

// Número principal (para a evolução) e se "maior é melhor".
const MAIOR_MELHOR = { ikdc: true, lysholm: true, faam: true, fhsq: true };
const UNIDADE = { faam: "% AVD", oswestry: "%" };
function principal(qid, r) {
  if (r == null) return null;
  if (typeof r === "number") return r;
  switch (qid) {
    case "faam": return r.avdPct;
    case "oswestry": return r.pct;
    default: return typeof r.total === "number" ? r.total : null;
  }
}
// Registros antigos só têm o texto: tira o número dele.
function valorDoTexto(score) {
  const s = String(score || "");
  if (/object/i.test(s)) return null;
  const t = s.match(/Total:?\s*(-?\d+(?:[.,]\d+)?)/i) || s.match(/(-?\d+(?:[.,]\d+)?)/);
  return t ? parseFloat(t[1].replace(",", ".")) : null;
}
function lysholmClasse(v) { return v >= 95 ? "Excelente" : v >= 84 ? "Bom" : v >= 65 ? "Regular" : "Ruim"; }

window.MQ = {
  Q: QUESTIONARIOS, REGIOES, GUIA,
  resumo, principal, valorDoTexto, lysholmClasse,
  maiorMelhor: (qid) => !!MAIOR_MELHOR[qid],
  unidade: (qid) => UNIDADE[qid] || "pts",
  // Versão da fórmula (2 = IKDC oficial de 18 itens e FIQR oficial, desde 18/12/2026).
  versao: (qid) => (QUESTIONARIOS[qid] && QUESTIONARIOS[qid].versao) || 1,
  perguntas: (qid) => QUESTIONARIOS[qid].sections.flatMap((s) => s.questions)
};
})();
