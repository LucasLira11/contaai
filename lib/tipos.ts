/** Um alimento identificado no prato, com valores para a porção indicada. */
export interface ItemNutricional {
  nome: string;
  porcao_g: number;
  kcal: number;
  proteina_g: number;
  carbo_g: number;
  gordura_g: number;
}

/** Formato exato que o modelo devolve (garantido pelo JSON schema). */
export interface AnaliseModelo {
  itens: ItemNutricional[];
  kcal_min: number;
  kcal_max: number;
  observacoes: string;
}

/** Soma de energia e macros. */
export interface Totais {
  kcal: number;
  proteina_g: number;
  carbo_g: number;
  gordura_g: number;
}

/** Faixa de incerteza (mínimo–máximo) para os totais. */
export interface Faixa {
  min: Totais;
  max: Totais;
}

/** Item na tela: guarda os valores originais do modelo e a porção atual. */
export interface ItemEmEdicao {
  id: string;
  base: ItemNutricional;
  porcao_g: number;
}

/** Refeição salva no histórico (localStorage). */
export interface Refeicao {
  id: string;
  /** Data/hora ISO 8601 de quando foi salva. */
  criadaEm: string;
  itens: ItemNutricional[];
  totais: Totais;
  faixa: Faixa;
  observacoes?: string;
  /** Miniatura pequena em data URL (JPEG), opcional. */
  miniatura?: string;
}

/** Corpo de erro devolvido pela rota /api/analyze. */
export interface ErroApi {
  erro: string;
  codigo:
    | "sem_passcode"
    | "config"
    | "imagem_invalida"
    | "imagem_grande"
    | "cota"
    | "sem_alimentos"
    | "modelo"
    | "interno";
}
