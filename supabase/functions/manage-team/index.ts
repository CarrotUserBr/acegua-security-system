import { createClient } from "npm:@supabase/supabase-js@2";

const teamAuthDomain = "users.acegua.invalid";
const developerRoleId = "00000000-0000-4000-8000-000000000001";
const allowedCompanies = ["cenoura_tech_solutions", "acegua_security"];

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function respond(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function hasPermission(permissions: Record<string, unknown>, permission: string) {
  return permissions[permission] === true;
}

function canGrantRole(
  ownPermissions: Record<string, unknown>,
  targetPermissions: Record<string, unknown>,
  isDeveloper = false,
) {
  return isDeveloper || Object.entries(targetPermissions)
    .every(([permission, allowed]) => allowed !== true || hasPermission(ownPermissions, permission));
}

function parseCompanyAssignments(value: unknown) {
  if (!Array.isArray(value) || value.length === 0) return null;
  const companies = value.filter((company): company is string => typeof company === "string");
  if (companies.length !== value.length
    || new Set(companies).size !== companies.length
    || !companies.every((company) => allowedCompanies.includes(company))) {
    return null;
  }
  return companies;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return respond({ error: "Método não permitido." }, 405);

  const projectUrl = Deno.env.get("SUPABASE_URL");
  const publishableKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!projectUrl || !publishableKey || !serviceRoleKey) {
    console.error("Variáveis obrigatórias do Supabase não estão configuradas.");
    return respond({ error: "A função de equipe não está configurada corretamente." }, 500);
  }

  const authorization = request.headers.get("Authorization") || "";
  const accessToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) return respond({ error: "Sessão autenticada obrigatória." }, 401);

  const authClient = createClient(projectUrl, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const adminClient = createClient(projectUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: authData, error: authError } = await authClient.auth.getUser(accessToken);
  if (authError || !authData.user) return respond({ error: "Sua sessão não é válida." }, 401);
  const caller = authData.user;

  let payload: Record<string, unknown>;
  try {
    payload = await request.json();
  } catch {
    return respond({ error: "O conteúdo enviado não é um JSON válido." }, 400);
  }

  if (payload.action === "change-temporary-password") {
    const password = payload.password;
    if (typeof password !== "string" || password.length < 8 || password.length > 72) {
      return respond({ error: "A nova senha deve ter entre 8 e 72 caracteres." }, 400);
    }
    if (caller.app_metadata?.must_change_password !== true) {
      return respond({ error: "Esta conta não precisa trocar a senha inicial." }, 409);
    }

    const appMetadata = { ...caller.app_metadata, must_change_password: false };
    const { error } = await adminClient.auth.admin.updateUserById(caller.id, {
      password,
      app_metadata: appMetadata,
    });
    if (error) {
      console.error("Falha ao atualizar a senha inicial.", error);
      return respond({ error: "Não foi possível atualizar sua senha. Tente novamente." }, 400);
    }
    return respond({ success: true });
  }

  if (payload.action !== "create-user" && payload.action !== "reset-user-password" && payload.action !== "delete-user") {
    return respond({ error: "Ação não reconhecida." }, 400);
  }
  if (caller.app_metadata?.must_change_password === true) {
    return respond({ error: "Troque sua senha inicial antes de gerenciar usuários." }, 403);
  }

  const { data: callerProfile, error: profileError } = await adminClient
    .from("user_profiles")
    .select("role_id,companies,can_complete_orders_with_exception")
    .eq("user_id", caller.id)
    .maybeSingle();
  if (profileError) {
    console.error("Falha ao consultar o perfil do solicitante.", profileError);
    return respond({ error: "Não foi possível validar suas permissões." }, 500);
  }
  if (!callerProfile) return respond({ error: "Seu usuário ainda não possui um cargo atribuído." }, 403);

  const { data: callerRole, error: callerRoleError } = await adminClient
    .from("roles")
    .select("permissions")
    .eq("id", callerProfile.role_id)
    .single();
  if (callerRoleError) {
    console.error("Falha ao consultar as permissões do solicitante.", callerRoleError);
    return respond({ error: "Não foi possível validar suas permissões." }, 500);
  }

  const isDeveloper = callerProfile.role_id === developerRoleId;
  const callerPermissions = callerRole.permissions as Record<string, unknown>;
  const ownPermissions = {
    ...callerPermissions,
    ...(callerProfile.can_complete_orders_with_exception && callerPermissions["orders.complete"] === true
      ? { "orders.complete_with_exception": true }
      : {}),
  };
  const isDeletingUser = payload.action === "delete-user";
  if (!isDeveloper && !hasPermission(ownPermissions, isDeletingUser ? "users.delete" : "users.manage")) {
    return respond({ error: isDeletingUser ? "Você não tem permissão para excluir usuários." : "Você não tem permissão para gerenciar usuários." }, 403);
  }

  if (isDeletingUser) {
    const userId = typeof payload.userId === "string" ? payload.userId : "";
    if (!userId) return respond({ error: "Selecione um usuário válido." }, 400);
    if (userId === caller.id) return respond({ error: "Você não pode excluir sua própria conta por esta tela." }, 403);

    const { data: targetProfile, error: targetProfileError } = await adminClient
      .from("user_profiles")
      .select("user_id,role_id")
      .eq("user_id", userId)
      .maybeSingle();
    if (targetProfileError) {
      console.error("Falha ao consultar o perfil do usuário selecionado para exclusão.", targetProfileError);
      return respond({ error: "Não foi possível validar o usuário selecionado." }, 500);
    }
    if (!targetProfile) return respond({ error: "O usuário selecionado não foi encontrado." }, 404);
    if (targetProfile.role_id === developerRoleId) {
      return respond({ error: "O usuário Developer está protegido e não pode ser excluído por esta tela." }, 403);
    }

    const { data: targetRole, error: targetRoleError } = await adminClient
      .from("roles")
      .select("is_system")
      .eq("id", targetProfile.role_id)
      .single();
    if (targetRoleError) {
      console.error("Falha ao consultar o cargo do usuário selecionado para exclusão.", targetRoleError);
      return respond({ error: "Não foi possível validar o cargo do usuário selecionado." }, 500);
    }
    if (targetRole.is_system) {
      return respond({ error: "Usuários com cargos protegidos não podem ser excluídos por esta tela." }, 403);
    }

    const { error: deleteError } = await adminClient.auth.admin.deleteUser(userId);
    if (deleteError) {
      console.error("Falha ao excluir usuário da equipe.", deleteError);
      return respond({ error: "Não foi possível excluir o usuário selecionado." }, 400);
    }
    return respond({ success: true });
  }

  if (payload.action === "reset-user-password") {
    const userId = typeof payload.userId === "string" ? payload.userId : "";
    const password = payload.password;
    if (!userId) return respond({ error: "Selecione um usuário válido." }, 400);
    if (userId === caller.id) return respond({ error: "Você não pode redefinir sua própria senha por esta tela." }, 403);
    if (typeof password !== "string" || password.length < 8 || password.length > 72) {
      return respond({ error: "A senha temporária deve ter entre 8 e 72 caracteres." }, 400);
    }

    const { data: targetProfile, error: targetProfileError } = await adminClient
      .from("user_profiles")
      .select("user_id,role_id")
      .eq("user_id", userId)
      .maybeSingle();
    if (targetProfileError) {
      console.error("Falha ao consultar o perfil do usuário selecionado.", targetProfileError);
      return respond({ error: "Não foi possível validar o usuário selecionado." }, 500);
    }
    if (!targetProfile) return respond({ error: "O usuário selecionado não foi encontrado." }, 404);

    const { data: targetRole, error: targetRoleError } = await adminClient
      .from("roles")
      .select("permissions,is_system")
      .eq("id", targetProfile.role_id)
      .single();
    if (targetRoleError) {
      console.error("Falha ao consultar o cargo do usuário selecionado.", targetRoleError);
      return respond({ error: "Não foi possível validar o cargo do usuário selecionado." }, 500);
    }
    if (targetRole.is_system || !canGrantRole(ownPermissions, targetRole.permissions as Record<string, unknown>, isDeveloper)) {
      return respond({ error: "Você não pode redefinir a senha deste usuário." }, 403);
    }

    const { data: targetAuth, error: targetAuthError } = await adminClient.auth.admin.getUserById(userId);
    if (targetAuthError || !targetAuth.user) {
      console.error("Falha ao consultar a conta do usuário selecionado.", targetAuthError);
      return respond({ error: "Não foi possível localizar a conta do usuário." }, 500);
    }
    const { error: updatePasswordError } = await adminClient.auth.admin.updateUserById(userId, {
      password,
      app_metadata: { ...targetAuth.user.app_metadata, must_change_password: true },
    });
    if (updatePasswordError) {
      console.error("Falha ao redefinir a senha do usuário.", updatePasswordError);
      return respond({ error: "Não foi possível redefinir a senha do usuário." }, 400);
    }
    return respond({ success: true });
  }

  const fullName = typeof payload.fullName === "string" ? payload.fullName.trim() : "";
  const username = typeof payload.username === "string" ? payload.username.trim().toLowerCase() : "";
  const password = payload.password;
  const roleId = typeof payload.roleId === "string" ? payload.roleId : "";
  if (fullName.length < 2 || fullName.length > 90) {
    return respond({ error: "Informe um nome com pelo menos 2 caracteres." }, 400);
  }
  if (!/^[a-z0-9][a-z0-9._-]{1,30}[a-z0-9]$/.test(username) || username.includes("..")) {
    return respond({ error: "Use um nome de usuário de 3 a 32 caracteres: letras sem acento, números, ponto, hífen ou sublinhado." }, 400);
  }
  if (typeof password !== "string" || password.length < 8 || password.length > 72) {
    return respond({ error: "A senha inicial deve ter entre 8 e 72 caracteres." }, 400);
  }
  if (!roleId) return respond({ error: "Selecione um cargo para o usuário." }, 400);
  const email = `${username}@${teamAuthDomain}`;

  const { data: targetRole, error: targetRoleError } = await adminClient
    .from("roles")
    .select("permissions")
    .eq("id", roleId)
    .single();
  if (targetRoleError) {
    console.error("Falha ao consultar o cargo selecionado.", targetRoleError);
    return respond({ error: "Não foi possível validar o cargo selecionado." }, 400);
  }
  const targetPermissions = targetRole.permissions as Record<string, unknown>;
  const canCompleteWithException = payload.canCompleteWithException === true;
  if (canCompleteWithException && !isDeveloper && !hasPermission(ownPermissions, "orders.complete_with_exception")) {
    return respond({ error: "Você não pode conceder a exceção individual de conclusão." }, 403);
  }
  if (canCompleteWithException && targetPermissions["orders.complete"] !== true) {
    return respond({ error: "O cargo selecionado precisa permitir concluir ordens." }, 400);
  }
  if (!canGrantRole(ownPermissions, targetPermissions, isDeveloper)) {
    return respond({ error: "Você não pode atribuir um cargo com permissões que não possui." }, 403);
  }
  if (roleId === developerRoleId && !isDeveloper) {
    return respond({ error: "Somente Developer pode atribuir o cargo Developer." }, 403);
  }
  const requestedCompanies = roleId === developerRoleId
    ? [...allowedCompanies]
    : parseCompanyAssignments(payload.companies);
  if (!requestedCompanies) {
    return respond({ error: "Selecione ao menos uma empresa válida para este usuário." }, 400);
  }
  const callerCompanies = Array.isArray(callerProfile.companies) ? callerProfile.companies : [];
  if (!isDeveloper && !requestedCompanies.every((company) => callerCompanies.includes(company))) {
    return respond({ error: "Você não pode atribuir empresas às quais não tem acesso." }, 403);
  }

  const { data: createdUser, error: createError } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, username },
    app_metadata: { must_change_password: true },
  });
  if (createError || !createdUser.user) {
    console.error("Falha ao criar usuário da equipe.", createError);
    return respond({ error: createError?.message || "Não foi possível criar o usuário." }, 400);
  }

  const { error: insertProfileError } = await adminClient.rpc("create_team_user_profile", {
    p_user_id: createdUser.user.id,
    p_full_name: fullName,
    p_email: email,
    p_role_id: roleId,
    p_companies: requestedCompanies,
    p_can_complete_orders_with_exception: canCompleteWithException,
    p_actor_user_id: caller.id,
  });
  if (insertProfileError) {
    const { error: rollbackError } = await adminClient.auth.admin.deleteUser(createdUser.user.id);
    if (rollbackError) console.error("Falha ao desfazer a criação incompleta da conta.", rollbackError);
    console.error("Falha ao criar o perfil do novo usuário.", insertProfileError);
    return respond({ error: "A conta não foi concluída porque não foi possível atribuir o cargo." }, 500);
  }

  return respond({ user: { id: createdUser.user.id, username, fullName, roleId, canCompleteWithException } }, 201);
});
