CREATE TABLE `bens` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`declaracao_id` integer NOT NULL,
	`grupo` text NOT NULL,
	`codigo` text NOT NULL,
	`descricao` text NOT NULL,
	`saldo_anterior` integer DEFAULT 0 NOT NULL,
	`saldo_atual` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`declaracao_id`) REFERENCES `declaracoes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `declaracoes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`pessoa_id` integer NOT NULL,
	`ano_calendario` integer NOT NULL,
	`status` text DEFAULT 'rascunho' NOT NULL,
	FOREIGN KEY (`pessoa_id`) REFERENCES `pessoas`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `declaracao_pessoa_ano` ON `declaracoes` (`pessoa_id`,`ano_calendario`);--> statement-breakpoint
CREATE TABLE `dependentes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`declaracao_id` integer NOT NULL,
	`pessoa_id` integer NOT NULL,
	`ano_calendario` integer NOT NULL,
	`parentesco` text NOT NULL,
	FOREIGN KEY (`declaracao_id`) REFERENCES `declaracoes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`pessoa_id`) REFERENCES `pessoas`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `dependente_pessoa_ano` ON `dependentes` (`pessoa_id`,`ano_calendario`);--> statement-breakpoint
CREATE TABLE `lancamentos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`declaracao_id` integer NOT NULL,
	`tipo` text NOT NULL,
	`dados` text NOT NULL,
	FOREIGN KEY (`declaracao_id`) REFERENCES `declaracoes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `pessoas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nome` text NOT NULL,
	`cpf` text NOT NULL,
	`data_nascimento` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pessoas_cpf_unique` ON `pessoas` (`cpf`);